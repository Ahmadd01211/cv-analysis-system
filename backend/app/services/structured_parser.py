import re

SECTION_KEYS = ["skills", "experience", "education", "certifications", "projects"]

# Section header patterns that indicate skill sections
SKILL_SECTION_PATTERNS = [
    r"technical\s*skills?",
    r"skills?",
    r"technologies?",
    r"competenc(?:y|ies)",
    r"expertise",
    r"proficienc(?:y|ies)",
    r"tools?\s*(?:&|and)?\s*technologies?",
    r"programming\s*(?:languages?)?",
    r"frameworks?",
]

EXPERIENCE_PATTERNS = [
    r"experience",
    r"work\s*history",
    r"employment",
    r"professional\s*experience",
    r"work\s*experience",
]

EDUCATION_PATTERNS = [
    r"education",
    r"academic",
    r"qualifications?",
    r"degrees?",
]

CERTIFICATION_PATTERNS = [
    r"certifications?",
    r"certificates?",
    r"licenses?",
    r"credentials?",
    r"accreditations?",
]


def _detect_section(line: str) -> str | None:
    """Detect which section a header line belongs to."""
    cleaned = line.lower().strip().strip("=#-_*: ")
    
    for pattern in SKILL_SECTION_PATTERNS:
        if re.search(pattern, cleaned):
            return "skills"
    
    for pattern in EXPERIENCE_PATTERNS:
        if re.search(pattern, cleaned):
            return "experience"
    
    for pattern in EDUCATION_PATTERNS:
        if re.search(pattern, cleaned):
            return "education"
    
    for pattern in CERTIFICATION_PATTERNS:
        if re.search(pattern, cleaned):
            return "certifications"
    
    if "project" in cleaned:
        return "projects"
    
    return None


def _is_section_header(line: str) -> bool:
    """Check if a line is likely a section header."""
    stripped = line.strip()
    
    # All caps header
    if stripped.isupper() and len(stripped) > 3:
        return True
    
    # Line with separator characters
    if stripped.startswith(("===", "---", "***", "###")):
        return True
    
    # Short line that looks like a header
    if len(stripped) < 50 and stripped.endswith(":"):
        return True
    
    # Check if it matches known section patterns
    if _detect_section(stripped):
        return True
    
    return False


def _extract_sections(text: str) -> dict[str, list[str]]:
    sections: dict[str, list[str]] = {key: [] for key in SECTION_KEYS}
    lines = text.splitlines()
    current_section = None
    
    for i, line in enumerate(lines):
        stripped = line.strip()
        if not stripped:
            continue
        
        # Skip separator lines
        if all(c in "=-_*#" for c in stripped):
            continue
        
        # Check if this is a section header
        if _is_section_header(stripped):
            detected = _detect_section(stripped)
            if detected:
                current_section = detected
                continue
        
        # Add content to current section
        if current_section and stripped:
            sections[current_section].append(stripped)
    
    return sections


def _extract_skills_from_text(text: str) -> list[str]:
    """Extract skills from CV text using pattern matching."""
    skills = set()
    
    # Common tech skills pattern
    tech_patterns = [
        r'\b(React(?:\.js)?|Vue(?:\.js)?|Angular(?:\.js)?|Next\.js|Nuxt\.js)\b',
        r'\b(Node(?:\.js)?|Express(?:\.js)?|FastAPI|Django|Flask|Spring\s*Boot?)\b',
        r'\b(Python|JavaScript|TypeScript|Java|C\+\+|C#|Go|Rust|Ruby|PHP|Kotlin|Swift)\b',
        r'\b(PostgreSQL|MySQL|MongoDB|Redis|Elasticsearch|DynamoDB|SQLite)\b',
        r'\b(AWS|Azure|GCP|Google\s*Cloud|Amazon\s*Web\s*Services)\b',
        r'\b(Docker|Kubernetes|K8s|CI/CD|Jenkins|GitHub\s*Actions?)\b',
        r'\b(Git|GitHub|GitLab|Bitbucket)\b',
        r'\b(REST(?:ful)?(?:\s*API)?|GraphQL|gRPC)\b',
        r'\b(HTML5?|CSS3?|SCSS|SASS|Tailwind(?:\s*CSS)?|Bootstrap)\b',
        r'\b(Redux|MobX|Zustand|Recoil)\b',
        r'\b(Jest|Mocha|Pytest|JUnit|Cypress|Selenium)\b',
        r'\b(Figma|Sketch|Adobe\s*XD)\b',
        r'\b(Jira|Confluence|Trello|Asana)\b',
        r'\b(Linux|Unix|Windows\s*Server)\b',
        r'\b(Agile|Scrum|Kanban)\b',
        r'\b(Machine\s*Learning|Deep\s*Learning|TensorFlow|PyTorch|Keras)\b',
        r'\b(Data\s*Science|Data\s*Analysis|Pandas|NumPy|Scikit-learn)\b',
    ]
    
    for pattern in tech_patterns:
        matches = re.findall(pattern, text, re.IGNORECASE)
        skills.update(match.strip() for match in matches if match)
    
    return list(skills)


def parse_structured_profile(text: str) -> dict[str, list[str]]:
    sections = _extract_sections(text)
    
    # If skills section is empty, extract from full text
    if not sections["skills"]:
        sections["skills"] = _extract_skills_from_text(text)
    else:
        # Also extract additional skills from the skills section content
        skills_text = " ".join(sections["skills"])
        extracted = _extract_skills_from_text(skills_text)
        sections["skills"] = list(set(sections["skills"] + extracted))
    
    return sections
