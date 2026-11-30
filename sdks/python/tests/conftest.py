"""Shared fixtures: the OpenAPI document snapshot and clients pointed at a fake host."""

from __future__ import annotations

import json
from collections.abc import AsyncIterator, Iterator
from pathlib import Path

import pytest
from pydantic import JsonValue

from templr import AsyncTemplr, Templr

BASE_URL = "https://templr.test"
API_KEY = "tmpl_test_key"
SPEC_PATH = Path(__file__).parent / "openapi.json"


@pytest.fixture(scope="session")
def spec() -> dict[str, JsonValue]:
    """The OpenAPI document of the REST API v1 (regenerate with `make sdk-python-spec`)."""
    document = json.loads(SPEC_PATH.read_text(encoding="utf-8"))
    assert isinstance(document, dict)
    return document


@pytest.fixture
def client() -> Iterator[Templr]:
    """A sync client for the fake host."""
    with Templr(api_key=API_KEY, base_url=BASE_URL) as instance:
        yield instance


@pytest.fixture
async def async_client() -> AsyncIterator[AsyncTemplr]:
    """An async client for the fake host."""
    async with AsyncTemplr(api_key=API_KEY, base_url=BASE_URL) as instance:
        yield instance


@pytest.fixture
def anyio_backend() -> str:
    """Runs async tests on asyncio only."""
    return "asyncio"
