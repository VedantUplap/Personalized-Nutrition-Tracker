import sys
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Ensure app package is importable
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from app.routes.predict import router as predict_router

app = FastAPI(
    title="NutriTrack AI — ML Service",
    description="Adaptive & Predictive Personalized Nutrition Intelligence Service",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(predict_router, prefix="/api/ml", tags=["ML Intelligence"])

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "NutriTrack AI ML Service",
        "version": "1.0.0"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
