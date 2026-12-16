
import uuid
from unittest.mock import MagicMock
from unittest.mock import patch
from backend.database import database
from backend.database.database import SessionLocal
from backend.database.crud import (
    create_user,
    get_user_by_email,
    get_user_by_id,
    create_conversation,
    get_user_conversations,
    get_conversation_by_id,
    delete_conversation,
    create_message,
    get_conversation_messages,
)
from backend.models.user import User


def test_complete_crud_operations():

    # Open a database session
    db = SessionLocal()

    # Generate a unique email for this test
    email = f"test_{uuid.uuid4().hex}@example.com"

    try:
        # 1. CREATE USER
        user = create_user(
            db,
            full_name="Test User",
            email=email,
            hashed_password="test_hashed_password"
        )

        assert user.id is not None
        assert user.email == email

        # 2. READ USER
        found_user = get_user_by_email(db, email)
        assert found_user.id == user.id

        found_user_by_id = get_user_by_id(db, user.id)
        assert found_user_by_id.email == email

        # 3. CREATE CONVERSATION
        conversation = create_conversation(
            db,
            user_id=user.id,
            title="Test Conversation"
        )

        assert conversation.id is not None
        assert conversation.user_id == user.id

        # 4. READ CONVERSATIONS
        conversations = get_user_conversations(db, user.id)
        assert len(conversations) == 1

        found_conversation = get_conversation_by_id(
            db,
            conversation.id,
            user.id
        )
        assert found_conversation is not None

        # Verify ownership protection
        assert get_conversation_by_id(
            db,
            conversation.id,
            user.id + 999999
        ) is None

        # 5. CREATE MESSAGES
        create_message(
            db,
            conversation.id,
            "user",
            "Hello MediAssist AI!"
        )

        create_message(
            db,
            conversation.id,
            "assistant",
            "Hello! How can I help you?"
        )

        # 6. READ CHAT HISTORY
        messages = get_conversation_messages(
            db,
            conversation.id
        )

        assert len(messages) == 2
        assert messages[0].role == "user"
        assert messages[1].role == "assistant"

        # 7. TEST INVALID MESSAGE ROLE
        try:
            create_message(
                db,
                conversation.id,
                "admin",
                "Invalid message"
            )
            assert False, "Invalid role should raise ValueError"
        except ValueError:
            pass

        # 8. DELETE CONVERSATION
        deleted = delete_conversation(
            db,
            conversation.id,
            user.id
        )

        assert deleted is True

        # Verify conversation was deleted
        assert get_conversation_by_id(
            db,
            conversation.id,
            user.id
        ) is None

        # Verify associated messages were deleted
        assert get_conversation_messages(
            db,
            conversation.id
        ) == []

    finally:
        # Remove the test user and close the session
        try:
            if "user" in locals() and user.id is not None:
                db.query(User).filter(
                    User.id == user.id
                ).delete(synchronize_session=False)
                db.commit()
        finally:
            db.close()

def test_create_user_rolls_back_on_database_error():
    # Create a mock database session
    db = MagicMock()

    # Simulate a database commit failure
    db.commit.side_effect = Exception("Database error")

    # Verify that the exception is raised
    try:
        create_user(
            db,
            full_name="Test User",
            email="failure@example.com",
            hashed_password="hashed_password"
        )
        assert False, "Expected database error"
    except Exception as error:
        assert str(error) == "Database error"

    # Verify that rollback was called
    db.rollback.assert_called_once()

def test_create_conversation_rolls_back_on_database_error():
    # Create a mock database session
    db = MagicMock()

    # Simulate a database commit failure
    db.commit.side_effect = Exception("Database error")

    try:
        create_conversation(
            db,
            user_id=1,
            title="Test Conversation"
        )
        assert False, "Expected database error"
    except Exception as error:
        assert str(error) == "Database error"

    # Verify that rollback was called
    db.rollback.assert_called_once()


def test_delete_conversation_rolls_back_on_database_error():
    # Create a mock database session
    db = MagicMock()

    # Simulate an existing conversation
    conversation = MagicMock()

    # Make the lookup return the conversation
    db.query.return_value.filter.return_value.first.return_value = conversation

    # Simulate a database commit failure
    db.commit.side_effect = Exception("Database error")

    try:
        delete_conversation(
            db,
            conversation_id=1,
            user_id=1
        )
        assert False, "Expected database error"
    except Exception as error:
        assert str(error) == "Database error"

    # Verify deletion and rollback
    db.delete.assert_called_once_with(conversation)
    db.rollback.assert_called_once()

def test_create_message_rolls_back_on_database_error():
    # Create a mock database session
    db = MagicMock()

    # Simulate a database commit failure
    db.commit.side_effect = Exception("Database error")

    try:
        create_message(
            db,
            conversation_id=1,
            role="user",
            content="Hello MediAssist AI!"
        )
        assert False, "Expected database error"
    except Exception as error:
        assert str(error) == "Database error"

    # Verify rollback was called
    db.rollback.assert_called_once()

def test_delete_nonexistent_conversation():
    # Create a mock database session
    db = MagicMock()

    # Simulate no conversation found
    db.query.return_value.filter.return_value.first.return_value = None

    # Attempt to delete a nonexistent conversation
    result = delete_conversation(
        db,
        conversation_id=999,
        user_id=1
    )

    # Verify the function returns False
    assert result is False

    # Verify that no deletion or commit was attempted
    db.delete.assert_not_called()
    db.commit.assert_not_called()

def test_create_message_when_conversation_does_not_exist():
    # Create a mock database session
    db = MagicMock()

    # Allow the message to be saved successfully
    db.commit.return_value = None

    # Simulate no conversation found during lookup
    db.query.return_value.filter.return_value.first.return_value = None

    # Create a message
    message = create_message(
        db,
        conversation_id=999,
        role="user",
        content="Hello!"
    )

    # Verify the message was created
    assert message is not None

    # Verify the message was saved and refreshed
    db.add.assert_called_once()
    db.refresh.assert_called_once_with(message)

    # Only one commit should occur because no conversation exists
    assert db.commit.call_count == 1


def test_get_db_creates_and_closes_session():
    # Create a mock database session
    mock_db = MagicMock()

    # Replace SessionLocal with our mock
    with patch.object(database, "SessionLocal", return_value=mock_db):

        # Get the database generator
        db_generator = database.get_db()

        # Retrieve the session
        db = next(db_generator)

        # Verify the correct session was yielded
        assert db is mock_db

        # Finish the generator to trigger cleanup
        try:
            next(db_generator)
        except StopIteration:
            pass

        # Verify the session was closed
        mock_db.close.assert_called_once()

def test_get_db_closes_session_after_exception():
    # Create a mock database session
    mock_db = MagicMock()

    # Replace SessionLocal with our mock
    with patch.object(database, "SessionLocal", return_value=mock_db):

        # Get the database generator
        db_generator = database.get_db()

        # Retrieve the session
        db = next(db_generator)

        assert db is mock_db

        # Simulate an exception inside the generator
        try:
            db_generator.throw(RuntimeError("Test database error"))
        except RuntimeError as error:
            assert str(error) == "Test database error"

        # Verify the session was closed
        mock_db.close.assert_called_once()
