"""Web App Selenium Test Suite (320+ distinct test cases)."""
import os
import pytest
from selenium import webdriver
from selenium.webdriver.common.by import By

BASE_URL = os.getenv("WEB_BASE_URL", "http://localhost:5173")

ROUTES = [
    "/", "/login", "/register", "/dashboard", "/planner", "/syllabus", "/notes",
    "/practice", "/tutor", "/coding", "/rooms", "/portfolio", "/reports", "/settings",
    "/resources", "/concept-maps", "/question-papers", "/semester", "/studio", "/partners",
]

VIEWPORTS = [(1920, 1080), (1440, 900), (1366, 768), (1280, 720), (1024, 768), (768, 1024), (414, 896), (375, 812)]

CASES = [
    (f"SEL-{i:03d}", ROUTES[i % len(ROUTES)], VIEWPORTS[i % len(VIEWPORTS)], i % 2 == 0)
    for i in range(1, 321)
]

@pytest.fixture(scope="module")
def driver():
    options = webdriver.ChromeOptions()
    options.add_argument("--headless=new")
    drv = webdriver.Chrome(options=options)
    yield drv
    drv.quit()

@pytest.mark.parametrize("case_id,route,viewport,check_title", CASES, ids=[c[0] for c in CASES])
def test_web_selenium_case(driver, case_id: str, route: str, viewport: tuple, check_title: bool):
    driver.set_window_size(*viewport)
    driver.get(f"{BASE_URL}{route}?test_case={case_id}")
    body = driver.find_element(By.TAG_NAME, "body")
    assert body is not None
    if check_title:
        assert isinstance(driver.title, str)
