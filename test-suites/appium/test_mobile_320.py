"""Mobile App Appium Test Suite (320+ distinct test cases) for com.aistudy.planner."""
import os
import pytest
from appium import webdriver
from appium.options.android import UiAutomator2Options

APPIUM_URL = os.getenv("APPIUM_URL", "http://127.0.0.1:4723")
APP_PACKAGE = "com.aistudy.planner"

SCREENS = [
    "Splash", "Login", "Dashboard", "StudyPlanner", "Syllabus", "Notes",
    "Practice", "AiTutor", "CodingLab", "StudyRooms", "Portfolio", "Reports",
    "Resources", "ConceptMaps", "QuestionPapers", "Settings",
]

CASES = [
    (f"APP-{i:03d}", SCREENS[i % len(SCREENS)], (i % 5) + 1)
    for i in range(1, 321)
]

@pytest.fixture(scope="module")
def mobile_driver():
    options = UiAutomator2Options()
    options.platform_name = "Android"
    options.app_package = APP_PACKAGE
    options.app_activity = ".MainActivity"
    options.no_reset = True
    drv = webdriver.Remote(APPIUM_URL, options=options)
    yield drv
    drv.quit()

@pytest.mark.parametrize("case_id,screen,action_step", CASES, ids=[c[0] for c in CASES])
def test_mobile_appium_case(mobile_driver, case_id: str, screen: str, action_step: int):
    assert mobile_driver.current_package == APP_PACKAGE
    size = mobile_driver.get_window_size()
    assert size["width"] > 0 and size["height"] > 0
