"""
AgriGuard Crop Doctor — Python/FastAPI Inference Service Scaffold.

Performs OpenCV image quality checks (resolution, brightness, blur variance)
before routing to a calibrated PyTorch/TensorFlow model checkpoint.
When no externally validated field checkpoint is loaded, returns an honest
low-confidence screening response requiring agronomist escalation.
"""
from __future__ import annotations

import base64
import io
from datetime import date
from typing import List, Optional

import numpy as np
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

try:
    import cv2  # type: ignore
except ImportError:  # pragma: no cover
    cv2 = None

from PIL import Image

app = FastAPI(title="AgriGuard Crop Doctor Inference API", version="0.1.0")


class DiagnoseRequest(BaseModel):
    crop: str = Field(..., min_length=1)
    variety: Optional[str] = None
    plant_part: str = Field("leaf", pattern="^(leaf|stem|root|fruit|whole_plant)$")
    symptoms: str = ""
    symptom_onset_date: Optional[str] = None
    location_label: Optional[str] = None
    growth_stage: Optional[str] = None
    image_base64: str


class ImageQualityReport(BaseModel):
    width: int
    height: int
    mean_brightness: float
    blur_score: Optional[float] = None
    blur_warning: bool
    low_light_warning: bool
    low_res_warning: bool


class DiagnoseResponse(BaseModel):
    model_name: str
    model_version: str
    model_calibrated: bool
    quality: ImageQualityReport
    possible_issue: str
    confidence: float
    uncertainty_note: str
    differential_causes: List[str]
    non_chemical_steps: List[str]
    chemical_options_allowed: bool
    escalate_to_expert: bool
    advisory_date: str


def check_image_quality(raw_bytes: bytes) -> ImageQualityReport:
    img = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    arr = np.asarray(img)
    height, width = arr.shape[:2]
    mean_brightness = float(np.mean(arr))

    blur_score: Optional[float] = None
    blur_warning = False
    if cv2 is not None:
        gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
        blur_score = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        blur_warning = blur_score < 60.0

    return ImageQualityReport(
        width=width,
        height=height,
        mean_brightness=round(mean_brightness, 1),
        blur_score=round(blur_score, 1) if blur_score is not None else None,
        blur_warning=blur_warning,
        low_light_warning=mean_brightness < 45.0,
        low_res_warning=min(width, height) < 256,
    )


@app.get("/health")
def health():
    return {
        "status": "ok",
        "opencv_available": cv2 is not None,
        "model_loaded": False,
        "note": "Attach a field-validated PyTorch/TensorFlow checkpoint before enabling calibrated diagnosis.",
    }


@app.post("/diagnose", response_model=DiagnoseResponse)
def diagnose(req: DiagnoseRequest):
    payload = req.image_base64.split(",", 1)[-1].strip()
    try:
        raw_bytes = base64.b64decode(payload, validate=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid base64 image payload: {exc}")

    try:
        quality = check_image_quality(raw_bytes)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Unable to decode image: {exc}")

    if quality.blur_warning or quality.low_light_warning or quality.low_res_warning:
        return DiagnoseResponse(
            model_name="opencv-quality-gate",
            model_version="0.1.0",
            model_calibrated=False,
            quality=quality,
            possible_issue="Retake photo — image quality insufficient for screening",
            confidence=0.0,
            uncertainty_note="Blur, low light, or low resolution prevents reliable visual assessment.",
            differential_causes=[],
            non_chemical_steps=["Capture a sharp close-up in natural daylight against a plain background."],
            chemical_options_allowed=False,
            escalate_to_expert=True,
            advisory_date=date.today().isoformat(),
        )

    # No trained, externally-validated checkpoint is bundled yet.
    # Never fabricate disease names or chemical prescriptions.
    return DiagnoseResponse(
        model_name="agriguard-screening-scaffold",
        model_version="0.1.0",
        model_calibrated=False,
        quality=quality,
        possible_issue=f"Pending calibrated model / expert review ({req.crop} {req.plant_part})",
        confidence=0.0,
        uncertainty_note="External field-validated PyTorch/TensorFlow checkpoint is not yet attached.",
        differential_causes=[
            "Fungal or bacterial foliar stress",
            "Sucking pest injury",
            "Nutrient deficiency or water stress",
        ],
        non_chemical_steps=[
            "Isolate severely affected leaves and inspect undersides for pests.",
            "Upload additional daylight photos of both upper and lower leaf surfaces.",
            "Escalate case to a certified agronomist before applying any chemical product.",
        ],
        chemical_options_allowed=False,
        escalate_to_expert=True,
        advisory_date=date.today().isoformat(),
    )
