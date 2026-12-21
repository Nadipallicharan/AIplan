from io import BytesIO
from zipfile import ZipFile
from unittest.mock import patch, AsyncMock
import pytest
from app.rag.document_loader import extract_pdf_pages
from app.core.study_files import normalize


@pytest.mark.parametrize("ext,path,xml",[
    ("docx","word/document.xml","<doc><p><r><t>Study energy transfer</t></r></p></doc>"),
    ("pptx","ppt/slides/slide1.xml","<slide><p><t>Study energy transfer</t></p></slide>"),
    ("odt","content.xml","<body><p>Study energy transfer</p></body>"),
    ("xlsx","xl/worksheets/sheet1.xml","<sheet><row><c t='inlineStr'><is><t>Study energy transfer</t></is></c></row></sheet>")])
def test_office_text(ext,path,xml):
    data=BytesIO()
    with ZipFile(data,"w") as z: z.writestr(path,xml)
    pdf=normalize(data.getvalue(),ext,None)
    assert "energy transfer" in extract_pdf_pages(pdf,False).full_text


def test_paper_text(client,alice_headers,bob_headers):
    url="/api/v1/question-papers"
    def upload(name,data):
        return client.post(url+"/upload",headers=alice_headers,files={"file":(name,data,"application/octet-stream")})
    assert upload("bad.docx",b"not a zip").status_code==422
    assert upload("bad.txt",b"\0abc").status_code==422
    r=upload("physics.md",b"1. Explain energy transfer in a closed system. (5 marks)")
    assert r.status_code==201
    pid=r.json()["data"]["id"]
    with patch("app.ai.groq_client.GroqClient.analyze_question_paper",AsyncMock(return_value={"questions":[{"text":"Explain energy transfer","topic":"Energy","marks":5}]})) as mock:
        result=client.post(url+"/analyze",headers=alice_headers,json={"paper_id":pid})
        assert "energy transfer" in mock.await_args.kwargs["text"]
        assert result.json()["data"]["topic_frequency"][0]["count"]==1
        assert client.get(url+"/"+pid+"/analysis",headers=bob_headers).status_code==403

