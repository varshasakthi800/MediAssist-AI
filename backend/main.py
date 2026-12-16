from fastapi import FastAPI

# Import application routers
from backend.routes.general_routes import router as general_router
from backend.routes.chat_routes import router as chat_router
from backend.routes.document_routes import router as document_router


# Create the FastAPI application
app = FastAPI(
    title="MediAssist AI",
    description="AI-powered Healthcare Assistant",
    version="1.0.0"
)


# Register application routers
app.include_router(general_router)
app.include_router(chat_router)
app.include_router(document_router)