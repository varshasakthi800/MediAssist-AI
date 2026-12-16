
# MediAssist AI 🩺

An AI-powered healthcare assistant that helps users understand health-related questions and extract meaningful information from medical PDF documents using Large Language Models (LLMs) and Retrieval-Augmented Generation (RAG).

## 🚀 Overview

MediAssist AI combines conversational AI with document-based question answering to make healthcare information easier to understand.

Users can ask general health-related questions or upload medical PDF reports and ask questions about their contents.

The system focuses on providing simple, context-aware explanations while avoiding unsupported medical conclusions.

## ✨ Features

- **AI Healthcare Chatbot:** Answers general health-related questions using an LLM.
- **PDF Upload:** Accepts medical PDF documents with file validation.
- **Text Extraction:** Extracts text from PDF documents using PyMuPDF.
- **Text Chunking:** Divides extracted text into smaller overlapping chunks.
- **Semantic Embeddings:** Generates text embeddings using Sentence Transformers.
- **Similarity-Based Retrieval:** Retrieves relevant document sections using cosine similarity.
- **RAG-Based Question Answering:** Generates answers grounded in retrieved document content.
- **Source Tracking:** Provides relevant source pages for document-based answers.
- **Input Validation:** Validates requests and uploaded PDF files.
- **Automated Testing:** Includes unit and API tests using Pytest.

## 🛠️ Tech Stack

| Technology | Purpose |
|---|---|
| Python | Backend development |
| FastAPI | REST API framework |
| Pydantic | Request validation |
| Groq API | Large Language Model integration |
| Sentence Transformers | Text embeddings |
| PyMuPDF | PDF text extraction |
| Pytest | Automated testing |
| Git & GitHub | Version control |

## 🏗️ Project Structure

```text
MediAssist-AI/
│
├── backend/
│   ├── database/
│   ├── models/
│   ├── routes/
│   │   ├── chat_routes.py
│   │   ├── document_routes.py
│   │   └── general_routes.py
│   ├── services/
│   │   ├── ai_service.py
│   │   ├── embedding_service.py
│   │   ├── pdf_service.py
│   │   ├── rag_service.py
│   │   ├── retrieval_service.py
│   │   └── text_service.py
│   └── main.py
│
├── docs/
│   └── development/
│
├── frontend/
│
├── tests/
│
├── sample_report.pdf
├── .gitignore
└── README.md
```

## ⚙️ Installation and Setup

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd MediAssist-AI
```

### 2. Create a virtual environment

```bash
python -m venv .venv
```

### 3. Activate the environment

Windows PowerShell:

```powershell
.\.venv\Scripts\Activate.ps1
```

### 4. Install dependencies

Install the packages required by the project:

```bash
pip install fastapi uvicorn python-dotenv groq pymupdf sentence-transformers python-multipart
```

Install testing dependencies:

```bash
pip install pytest pytest-cov httpx
```

### 5. Configure environment variables

Create a `.env` file in the project root:

```env
GROQ_API_KEY=your_groq_api_key
```

Replace the placeholder with your own API key.

**Important:** Never upload `.env` or expose API keys publicly.

### 6. Run the application

From the project root:

```bash
python -m uvicorn backend.main:app --reload
```

The application will be available at:

```text
http://127.0.0.1:8000
```

Interactive API documentation:

```text
http://127.0.0.1:8000/docs
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Welcome message |
| GET | `/health` | Application health check |
| POST | `/chat` | General AI healthcare chat |
| POST | `/upload-pdf` | Upload and extract PDF text |
| POST | `/ask-document` | Ask questions about document content |
| POST | `/analyze-pdf` | Analyze a PDF using RAG |

## 🧠 How RAG Works

MediAssist AI uses Retrieval-Augmented Generation to answer questions based on uploaded medical documents.

1. **Document Upload:** User uploads a medical PDF.
2. **Text Extraction:** Text is extracted from the PDF.
3. **Chunking:** Extracted text is divided into smaller sections.
4. **Embedding Generation:** Text chunks are converted into numerical vectors.
5. **Similarity Search:** Relevant chunks are retrieved based on the user's question.
6. **Answer Generation:** The LLM generates an answer using the retrieved information.
7. **Source Reference:** Relevant document pages are returned with the answer.

## 🧪 Testing

Run the complete test suite:

```bash
python -m pytest -v
```

Run tests with code coverage:

```bash
python -m pytest --cov=backend --cov-report=term-missing -v
```

## 🔒 Responsible AI

- Provides informational assistance, not professional medical diagnosis.
- Does not prescribe medication.
- Uses retrieved document information to ground document-based responses.
- Avoids inventing medical values that are absent from the uploaded document.
- Encourages users to consult qualified healthcare professionals for medical decisions.

## 🚧 Future Enhancements

- React and TypeScript frontend.
- PostgreSQL database integration.
- Vector database integration using pgvector.
- User authentication and authorization.
- Docker containerization.
- CI/CD pipeline.
- Cloud deployment.

## 👩‍💻 Author

Developed as an AI-powered healthcare technology project focused on Python, Generative AI, and Retrieval-Augmented Generation.
