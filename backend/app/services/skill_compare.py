from __future__ import annotations

import re
import numpy as np
from sentence_transformers import SentenceTransformer
from rapidfuzz import fuzz

MODEL = SentenceTransformer("all-MiniLM-L6-v2")

# Common skill aliases/variations
SKILL_ALIASES = {
    "react": ["react", "react.js", "reactjs", "react js"],
    "node": ["node", "node.js", "nodejs", "node js"],
    "javascript": ["javascript", "js", "es6", "es2015", "ecmascript"],
    "typescript": ["typescript", "ts"],
    "python": ["python", "python3", "py"],
    "postgresql": ["postgresql", "postgres", "psql", "pg"],
    "mongodb": ["mongodb", "mongo"],
    "docker": ["docker", "containerization"],
    "kubernetes": ["kubernetes", "k8s"],
    "aws": ["aws", "amazon web services", "ec2", "s3", "lambda"],
    "azure": ["azure", "microsoft azure"],
    "gcp": ["gcp", "google cloud", "google cloud platform"],
    "ci/cd": ["ci/cd", "cicd", "ci cd", "continuous integration", "continuous deployment"],
    "rest": ["rest", "rest api", "rest apis", "restful", "restful api"],
    "graphql": ["graphql", "graph ql"],
    "sql": ["sql", "mysql", "postgresql", "postgres", "sqlite"],
    "nosql": ["nosql", "mongodb", "redis", "dynamodb"],
    "git": ["git", "github", "gitlab", "bitbucket", "version control"],
    "html": ["html", "html5"],
    "css": ["css", "css3", "scss", "sass", "less"],
    "vue": ["vue", "vue.js", "vuejs", "vue js"],
    "angular": ["angular", "angular.js", "angularjs"],
    "express": ["express", "express.js", "expressjs"],
    "django": ["django"],
    "flask": ["flask"],
    "fastapi": ["fastapi", "fast api"],
    "spring": ["spring", "spring boot", "springboot"],
    "java": ["java", "jdk", "jvm"],
    "c#": ["c#", "csharp", "c sharp", ".net", "dotnet"],
    "c++": ["c++", "cpp"],
    "go": ["go", "golang"],
    "rust": ["rust"],
    "ruby": ["ruby", "ruby on rails", "rails", "ror"],
    "php": ["php", "laravel"],
    "machine learning": ["machine learning", "ml", "deep learning", "dl", "ai", "artificial intelligence"],
    "data science": ["data science", "data analysis", "data analytics"],
    "agile": ["agile", "scrum", "kanban", "sprint"],
    "redux": ["redux", "redux toolkit"],
    "next.js": ["next.js", "nextjs", "next js", "next"],
}


def _normalize_skill(skill: str) -> str:
    """Normalize a skill name for comparison."""
    return re.sub(r'[^a-z0-9+#.]', '', skill.lower().strip())


def _get_skill_variants(skill: str) -> list[str]:
    """Get all possible variants/aliases for a skill."""
    normalized = skill.lower().strip()
    variants = [normalized, _normalize_skill(skill)]
    
    # Check if skill matches any alias group
    for base_skill, aliases in SKILL_ALIASES.items():
        if normalized in aliases or any(alias in normalized for alias in aliases):
            variants.extend(aliases)
            variants.append(base_skill)
        # Also check if any alias matches the skill
        for alias in aliases:
            if alias in normalized or normalized in alias:
                variants.extend(aliases)
                break
    
    return list(set(variants))


def _skill_in_text(skill: str, cv_text: str) -> bool:
    """Check if a skill is present in CV text using multiple strategies."""
    normalized_cv = cv_text.lower()
    skill_lower = skill.lower().strip()
    
    # Strategy 1: Direct substring match
    if skill_lower in normalized_cv:
        return True
    
    # Strategy 2: Check all variants/aliases
    variants = _get_skill_variants(skill)
    for variant in variants:
        if variant in normalized_cv:
            return True
        # Word boundary match for short skills
        if len(variant) <= 4:
            pattern = r'\b' + re.escape(variant) + r'\b'
            if re.search(pattern, normalized_cv):
                return True
    
    # Strategy 3: Fuzzy match for longer skill names (multi-word skills)
    if len(skill_lower) > 5:
        # Split CV into words and check fuzzy match
        words = re.findall(r'\b[\w+#.-]+\b', normalized_cv)
        for word in words:
            if fuzz.ratio(skill_lower, word) > 85:
                return True
        
        # Check consecutive word combinations for multi-word skills
        if ' ' in skill_lower:
            skill_words = skill_lower.split()
            cv_words = normalized_cv.split()
            for i in range(len(cv_words) - len(skill_words) + 1):
                phrase = ' '.join(cv_words[i:i + len(skill_words)])
                if fuzz.ratio(skill_lower, phrase) > 80:
                    return True
    
    return False


def keyword_match(cv_text: str, required_skills: list[str]) -> tuple[list[str], list[str], float]:
    """Match required skills against CV text using multiple strategies."""
    present = []
    missing = []
    
    for skill in required_skills:
        if _skill_in_text(skill, cv_text):
            present.append(skill)
        else:
            missing.append(skill)
    
    score = len(present) / (len(required_skills) or 1)
    return present, missing, score


def semantic_similarity(job_description: str, cv_text: str) -> float:
    if not job_description or not cv_text:
        return 0.0
    embeddings = MODEL.encode([job_description, cv_text], convert_to_numpy=True)
    similarity = np.dot(embeddings[0], embeddings[1]) / (
        np.linalg.norm(embeddings[0]) * np.linalg.norm(embeddings[1])
    )
    return float(similarity)


def hybrid_score(job_description: str, cv_text: str, required_skills: list[str]) -> tuple[float, list[str], list[str]]:
    present, missing, keyword_score_value = keyword_match(cv_text, required_skills)
    semantic_score_value = semantic_similarity(job_description, cv_text)
    ats = 0.7 * keyword_score_value + 0.3 * semantic_score_value
    return ats, present, missing
