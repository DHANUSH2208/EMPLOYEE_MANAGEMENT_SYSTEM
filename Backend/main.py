"""Compatibility entry point for the original `uvicorn main:app` command."""

from app.main import app

__all__ = ["app"]
