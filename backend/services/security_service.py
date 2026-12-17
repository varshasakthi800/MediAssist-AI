
# Import PasswordHash from pwdlib
from pwdlib import PasswordHash


# Create the recommended password hashing configuration
password_hash = PasswordHash.recommended()


# Convert a plain-text password into a secure hash
def hash_password(password: str) -> str:
    return password_hash.hash(password)


# Check whether a password matches its stored hash
def verify_password(
    plain_password: str,
    hashed_password: str
) -> bool:
    return password_hash.verify(
        plain_password,
        hashed_password
    )
