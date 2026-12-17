
from backend.services.security_service import (
    hash_password,
    verify_password
)


# Test whether password hashing works
def test_hash_password():
    password = "TestPassword123!"

    hashed_password = hash_password(password)

    assert hashed_password != password
    assert hashed_password.startswith("$argon2id$")


# Test whether the correct password is verified
def test_verify_correct_password():
    password = "TestPassword123!"

    hashed_password = hash_password(password)

    assert verify_password(password, hashed_password) is True


# Test whether an incorrect password is rejected
def test_verify_incorrect_password():
    password = "TestPassword123!"

    hashed_password = hash_password(password)

    assert verify_password("WrongPassword123!", hashed_password) is False


# Test whether the same password produces different hashes
def test_password_hashes_are_unique():
    password = "TestPassword123!"

    first_hash = hash_password(password)
    second_hash = hash_password(password)

    assert first_hash != second_hash
