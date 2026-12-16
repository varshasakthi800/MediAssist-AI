
from types import SimpleNamespace
import pytest

from backend.services import ai_service


# Test when the Groq API key is missing
def test_generate_response_without_api_key(monkeypatch):

    monkeypatch.setattr(ai_service, "client", None)

    with pytest.raises(RuntimeError, match="Groq API key is missing"):
        ai_service.generate_response("What is fever?")


# Test when the AI model returns an empty response
def test_generate_response_with_empty_response(monkeypatch):

    # Create a fake empty AI response
    fake_client = SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(
                create=lambda **kwargs: SimpleNamespace(
                    choices=[
                        SimpleNamespace(
                            message=SimpleNamespace(content="")
                        )
                    ]
                )
            )
        )
    )

    monkeypatch.setattr(ai_service, "client", fake_client)

    with pytest.raises(RuntimeError, match="empty response"):
        ai_service.generate_response("What is fever?")
def test_generate_response_success(monkeypatch):
    fake_client = SimpleNamespace(
        chat=SimpleNamespace(
            completions=SimpleNamespace(
                create=lambda **kwargs: SimpleNamespace(
                    choices=[
                        SimpleNamespace(
                            message=SimpleNamespace(
                                content="  Hello! I am MediAssist AI.  "
                            )
                        )
                    ]
                )
            )
        )
    )

    monkeypatch.setattr(ai_service, "client", fake_client)

    response = ai_service.generate_response("What is fever?")

    assert response == "Hello! I am MediAssist AI."