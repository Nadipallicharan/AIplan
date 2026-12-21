"""Convert study materials to searchable PDFs for the existing document pipeline."""
import io
import re
import textwrap
from zipfile import ZipFile
from xml.etree import ElementTree as ET

from app.core.exceptions import ValidationError, ExternalServiceError

TEXT = set("txt md markdown csv tsv json jsonl xml yaml yml log tex py js jsx ts tsx java c cpp h hpp cs go rs rb sql css html ipynb srt vtt".split())
OFFICE = {"docx":"word/document.xml","pptx":r"ppt/slides/slide\d+\.xml",
          "xlsx":r"xl/worksheets/sheet\d+\.xml","odt":"content.xml","odp":"content.xml","ods":"content.xml"}
MEDIA = set("mp3 wav m4a ogg webm mp4 flac".split())


def office_text(content, ext):
    with ZipFile(io.BytesIO(content)) as z:
        entries = z.infolist()
        if len(entries)>2000 or sum(e.file_size for e in entries)>32_000_000:
            raise ValidationError("Document is too large when unpacked. Export a shorter PDF.")
        def xml(name):
            raw = z.read(name)
            if b"\0" in raw or b"<!" in raw or len(raw)>10_000_000:
                raise ValidationError("Unsupported XML structure. Export this document as PDF.")
            return ET.fromstring(raw)
        names = [e.filename for e in entries if re.fullmatch(OFFICE[ext],e.filename)]
        names.sort(key=lambda n:int(re.search(r"\d+",n)[0]) if re.search(r"\d+",n) else 0)
        strings = []
        if ext=="xlsx" and "xl/sharedStrings.xml" in z.namelist():
            strings = ["".join(si.itertext()) for si in xml("xl/sharedStrings.xml")]
        size=0
        for name in names:
            root=xml(name)
            if ext=="xlsx":
                for row in root.iterfind(".//{*}row"):
                    values=[]
                    for c in row.iterfind("{*}c"):
                        value=c.findtext("{*}v","")
                        if c.get("t")=="s": value=strings[int(value)]
                        if c.get("t")=="inlineStr": value="".join(c.itertext())
                        size+=len(value)+1
                        if size>180000: raise ValidationError("Please upload fewer rows.")
                        values.append(value)
                    yield " | ".join(values)
            else:
                for p in root.iter():
                    if p.tag.split("}")[-1] in ("p","h"):
                        yield "".join(p.itertext())


def normalize(content, ext, settings):
    import pymupdf as fitz
    try:
        if ext in OFFICE:
            text="\n".join(office_text(content,ext))
        elif ext in TEXT:
            text=content.decode("utf-8-sig")
            if "\0" in text: raise ValueError()
        elif ext in MEDIA:
            from groq import Groq
            try:
                text=Groq(api_key=settings.groq_api_key,timeout=70,max_retries=0).audio.transcriptions.create(
                    file=("recording."+ext,content),model="whisper-large-v3-turbo").text
            except Exception as exc:
                raise ExternalServiceError("Transcription unavailable") from exc
        else:
            raise ValidationError("Choose a supported document, recording or text file.")
        if not text.strip(): raise ValidationError("No text found. Try a text-based document or a clear photo.")
        if len(text)>180000: raise ValidationError("Split this material into files under 180,000 characters.")
        lines=[]
        for line in text.splitlines():
            lines.extend(textwrap.wrap(line,width=86,replace_whitespace=False) or [""])
            if len(lines)>15000: raise ValidationError("Split this file into smaller sections.")
        with fitz.open() as doc:
            for start in range(0,len(lines),50):
                page=doc.new_page()
                block="\n".join(lines[start:start+50])
                if block.isascii():
                    page.insert_text((34,48),block,fontname="cour",fontsize=10,lineheight=1.45)
                else:
                    from html import escape
                    page.insert_htmlbox(fitz.Rect(30,30,565,805),"<div>"+escape(block).replace("\n","<br>")+"</div>",css="div{font-size:10pt}")
            return doc.tobytes(garbage=4,deflate=True)
    except (ValidationError,ExternalServiceError):
        raise
    except Exception as exc:
        raise ValidationError("Cannot read this file. Try an unencrypted Office file, UTF-8 text or PDF.") from exc
