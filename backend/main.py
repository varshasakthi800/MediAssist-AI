import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import database configuration
from backend.database.database import Base, engine

# Register all database models
from backend import models

# Import application routers
from backend.routes.general_routes import router as general_router
from backend.routes.chat_routes import router as chat_router
from backend.routes.document_routes import router as document_router
from backend.routes.auth_routes import router as auth_router
from backend.routes.activity_routes import router as activity_router
from backend.routes.appointment_routes import router as appointment_router
from backend.routes.healthcare_routes import router as healthcare_router
from backend.routes.notification_routes import router as notification_router
from backend.routes.push_routes import router as push_router


# Create the FastAPI application
app = FastAPI(
    title="MediAssist AI",
    description="AI-powered Healthcare Assistant",
    version="1.0.0"
)


# Configure frontend access
FRONTEND_URL = os.getenv("FRONTEND_URL", "").rstrip("/")

allowed_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173"
]

if FRONTEND_URL:
    allowed_origins.append(FRONTEND_URL)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Create database tables
Base.metadata.create_all(bind=engine)


# Register application routers
app.include_router(general_router)
app.include_router(chat_router)
app.include_router(document_router)
app.include_router(auth_router)
app.include_router(activity_router)
app.include_router(appointment_router)
app.include_router(healthcare_router)
app.include_router(notification_router)
app.include_router(push_router)
