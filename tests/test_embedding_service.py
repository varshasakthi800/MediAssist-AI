from unittest.mock import MagicMock
import pytest

from backend.services import embedding_service


def test_generate_embedding_success(monkeypatch):

    # Create a fake embedding model
    fake_model = MagicMock()

    # Simulate the model returning a numerical vector
    fake_model.encode.return_value.tolist.return_value = [0.1, 0.2, 0.3]

    # Replace the real model with our fake model
    monkeypatch.setattr(embedding_service, "model", fake_model)

    # Generate the embedding
    result = embedding_service.generate_embedding("What is fever?")

    # Verify the returned vector
    assert result == [0.1, 0.2, 0.3]

    # Verify that the model received the correct text
    fake_model.encode.assert_called_once_with("What is fever?")


def test_generate_embedding_empty_text():

    with pytest.raises(ValueError, match="empty text"):
        embedding_service.generate_embedding("")