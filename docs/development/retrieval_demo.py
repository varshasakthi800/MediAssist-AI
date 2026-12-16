
from backend.services.retrieval_service import find_top_relevant_chunks

# Sample page-aware chunks
chunks = [
    {
        "page_number": 1,
        "text": "Haemoglobin: 13.5 g/dL"
    },
    {
        "page_number": 1,
        "text": "Blood Glucose: 95 mg/dL"
    },
    {
        "page_number": 1,
        "text": "Total Cholesterol: 180 mg/dL"
    },
    {
        "page_number": 2,
        "text": "Blood pressure reading: 120/80 mmHg"
    },
    {
        "page_number": 2,
        "text": "Vitamin D level: 30 ng/mL"
    }
]

# User question
question = "What is my blood glucose level?"

# Retrieve the top 3 relevant chunks
results = find_top_relevant_chunks(question, chunks, top_k=3)

# Display the results
print("\nTOP 3 RETRIEVED CHUNKS:")

for rank, result in enumerate(results, start=1):
    print("\nRank:", rank)
    print("Page Number:", result["page_number"])
    print("Text:", result["text"])
    print("Similarity Score:", round(result["similarity_score"], 4))
    print("--------------------------")


# Sample document chunks
chunks = [
    {
        "page_number": 1,
        "text": "Blood Glucose: 95 mg/dL"
    },
    {
        "page_number": 1,
        "text": "Haemoglobin: 13.5 g/dL"
    },
    {
        "page_number": 2,
        "text": "Blood pressure reading: 120/80 mmHg"
    }
]

# Test 1: Relevant question
question = "What is my blood glucose level?"

results = find_top_relevant_chunks(
    question,
    chunks,
    top_k=3,
    min_score=0.50
)

print("\nRELEVANT QUESTION RESULTS:")
print(results)

# Test 2: Unrelated question
question = "What is my electricity bill amount?"

results = find_top_relevant_chunks(
    question,
    chunks,
    top_k=3,
    min_score=0.30
)

print("\nUNRELATED QUESTION RESULTS:")
print(results)
