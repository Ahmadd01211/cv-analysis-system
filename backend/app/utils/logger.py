import logging

from fastapi import Request

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("recruiter-cv-analyzer")


def log_request(request: Request) -> None:
    logger.info("%s %s", request.method, request.url.path)
