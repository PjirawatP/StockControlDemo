import os
import uuid
from fastapi import UploadFile, HTTPException
from PIL import Image
from io import BytesIO

IMAGE_DIR = "files/images"
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_SIZE = 5 * 1024 * 1024  # 5MB
MAX_DIMENSION = 2000  # Maximum width or height

async def save_image(image: UploadFile) -> str:
    """
    Save uploaded image with validation and optimization
    
    Args:
        image: Uploaded image file
        
    Returns:
        str: Relative path to saved image
        
    Raises:
        HTTPException: If image validation fails
    """
    # Create directory if not exists
    os.makedirs(IMAGE_DIR, exist_ok=True)

    # Validate file extension
    ext = os.path.splitext(image.filename)[1].lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image type. Allowed: {', '.join(ALLOWED_EXTENSIONS)}"
        )

    # Read image bytes
    image_bytes = await image.read()
    
    # Validate file size
    if len(image_bytes) > MAX_SIZE:
        raise HTTPException(
            status_code=400,
            detail=f"Image too large. Maximum size: {MAX_SIZE // (1024 * 1024)}MB"
        )

    try:
        # Open and validate image
        img = Image.open(BytesIO(image_bytes))
        
        # Resize if too large
        if img.width > MAX_DIMENSION or img.height > MAX_DIMENSION:
            img.thumbnail((MAX_DIMENSION, MAX_DIMENSION), Image.Resampling.LANCZOS)
        
        # Convert RGBA to RGB if necessary (for JPEG)
        if img.mode == 'RGBA' and ext in ['.jpg', '.jpeg']:
            # Create white background
            background = Image.new('RGB', img.size, (255, 255, 255))
            background.paste(img, mask=img.split()[3])  # Use alpha channel as mask
            img = background
        
        # Generate unique filename
        image_name = f"{uuid.uuid4()}{ext}"
        image_path = os.path.join(IMAGE_DIR, image_name)
        
        # Save optimized image
        if ext in ['.jpg', '.jpeg']:
            img.save(image_path, 'JPEG', quality=85, optimize=True)
        elif ext == '.png':
            img.save(image_path, 'PNG', optimize=True)
        else:
            img.save(image_path, optimize=True)
        
        # Return relative path
        return image_path
        
    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Failed to process image: {str(e)}"
        )

def delete_image(image_path: str) -> bool:
    """
    Delete image file if it exists
    
    Args:
        image_path: Path to image file
        
    Returns:
        bool: True if deleted, False if file doesn't exist
    """
    try:
        if image_path and os.path.exists(image_path):
            os.remove(image_path)
            return True
        return False
    except Exception:
        return False