from fastapi import APIRouter

# Create a router for general application endpoints
router = APIRouter()


# Home endpoint
@router.get("/")
def home():
    return {
        "message": "Welcome to MediAssist AI!",
        "status": "Running successfully"
    }


# Health check endpoint
@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "application": "MediAssist AI"
    }