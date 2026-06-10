from typing import Optional, List
from fastapi import Depends, FastAPI, Form, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select
import uvicorn
from io import BytesIO
import os

from utils.file import save_image
from models.products import ProductModel
from config.database import create_db_and_tables, get_session

api = FastAPI()

api.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Mount static files for images
if not os.path.exists("files"):
    os.makedirs("files/images", exist_ok=True)
api.mount("/files", StaticFiles(directory="files"), name="files")

@api.on_event("startup")
def on_startup():
    create_db_and_tables()

@api.get("/")
def health_check():
    return {
        "status": "ok",
        "message": "FastAPI is running.",
        "data": {}
    }

from datetime import datetime

# ==================== Get All Products ====================
@api.get("/products")
async def get_products(session: Session = Depends(get_session)):
    """Get all products"""
    try:
        statement = select(ProductModel).order_by(ProductModel.created_at.desc())
        products = session.exec(statement).all()
        
        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "message": "Products retrieved successfully",
                "data": [
                    {
                        "id": p.id,
                        "name": p.name,
                        "model": p.model,
                        "serial_number": p.serial_number,
                        "description": p.description,
                        "owner": p.owner,
                        "status": p.status,
                        "borrowing_date": p.borrowing_date.isoformat() if p.borrowing_date else None,
                        "return_date": p.return_date.isoformat() if p.return_date else None,
                        "image_path": p.image_path,
                        "borrower": p.borrower,
                        "lender": p.lender,
                        "created_at": p.created_at.isoformat(),
                        "updated_at": p.updated_at.isoformat()
                    }
                    for p in products
                ]
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Add Product ====================
@api.post("/products/add")
async def add_product(
    name: Optional[str] = Form(None),
    model: Optional[str] = Form(None),
    serial_number: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    owner: Optional[str] = Form(None),
    status: Optional[str] = Form(None),
    borrowing_date: Optional[str] = Form(None),
    return_date: Optional[str] = Form(None),
    borrower: Optional[str] = Form(None),
    lender: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    session: Session = Depends(get_session)
):
    """Add a new product"""
    try:
        # Image handling
        image_path = None
        if image:
            image_path = await save_image(image)

        # Date parsing
        def parse_date(value: Optional[str]) -> Optional[datetime]:
            if not value:
                return None
            return datetime.fromisoformat(value)

        new_product = ProductModel(
            name=name,
            model=model,
            serial_number=serial_number,
            description=description,
            owner=owner,
            status=status,
            borrowing_date=parse_date(borrowing_date),
            return_date=parse_date(return_date),
            borrower=borrower,
            lender=lender,
            image_path=image_path,
        )

        session.add(new_product)
        session.commit()
        session.refresh(new_product)

        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "message": "Product added successfully",
                "data": {"id": new_product.id}
            }
        )
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Update Product ====================
@api.put("/products/{product_id}")
async def update_product(
    product_id: int,
    name: Optional[str] = Form(None),
    model: Optional[str] = Form(None),
    serial_number: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    owner: Optional[str] = Form(None),
    status: Optional[str] = Form(None),
    borrowing_date: Optional[str] = Form(None),
    return_date: Optional[str] = Form(None),
    borrower: Optional[str] = Form(None),
    lender: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    session: Session = Depends(get_session)
):
    """Update an existing product"""
    try:
        product = session.get(ProductModel, product_id)
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        # Update fields
        if name is not None:
            product.name = name
        if model is not None:
            product.model = model
        if serial_number is not None:
            product.serial_number = serial_number
        if description is not None:
            product.description = description
        if owner is not None:
            product.owner = owner
        if status is not None:
            product.status = status
        if borrower is not None:
            product.borrower = borrower
        if lender is not None:
            product.lender = lender

        # Date parsing
        def parse_date(value: Optional[str]) -> Optional[datetime]:
            if not value:
                return None
            return datetime.fromisoformat(value)

        if borrowing_date is not None:
            product.borrowing_date = parse_date(borrowing_date)
        if return_date is not None:
            product.return_date = parse_date(return_date)

        # Image handling
        if image:
            product.image_path = await save_image(image)

        session.add(product)
        session.commit()

        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "message": "Product updated successfully",
                "data": {"id": product.id}
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Delete Product ====================
@api.delete("/products/{product_id}")
async def delete_product(
    product_id: int,
    session: Session = Depends(get_session)
):
    """Delete a product"""
    try:
        product = session.get(ProductModel, product_id)
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")

        session.delete(product)
        session.commit()

        return JSONResponse(
            status_code=200,
            content={
                "status": "ok",
                "message": "Product deleted successfully",
                "data": {"id": product_id}
            }
        )
    except HTTPException:
        raise
    except Exception as e:
        session.rollback()
        raise HTTPException(status_code=500, detail=str(e))

# ==================== Export PDF ====================
@api.post("/export/pdf")
async def export_pdf(request: dict):
    """Export products to PDF with Thai language support"""
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.lib.units import inch
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.lib.enums import TA_CENTER
        
        # Register Thai font with fallback
        def setup_thai_font():
            """Try to register Thai fonts with multiple fallbacks"""
            try:
                # Try Sarabun (most common)
                pdfmetrics.registerFont(TTFont('ThaiFont', '/usr/share/fonts/truetype/tlwg/Sarabun.ttf'))
                pdfmetrics.registerFont(TTFont('ThaiFontBold', '/usr/share/fonts/truetype/tlwg/Sarabun-Bold.ttf'))
                return 'ThaiFont', 'ThaiFontBold'
            except:
                try:
                    # Fallback to Garuda
                    pdfmetrics.registerFont(TTFont('ThaiFont', '/usr/share/fonts/truetype/tlwg/Garuda.ttf'))
                    pdfmetrics.registerFont(TTFont('ThaiFontBold', '/usr/share/fonts/truetype/tlwg/Garuda-Bold.ttf'))
                    return 'ThaiFont', 'ThaiFontBold'
                except:
                    try:
                        # Fallback to Loma
                        pdfmetrics.registerFont(TTFont('ThaiFont', '/usr/share/fonts/truetype/tlwg/Loma.ttf'))
                        pdfmetrics.registerFont(TTFont('ThaiFontBold', '/usr/share/fonts/truetype/tlwg/Loma-Bold.ttf'))
                        return 'ThaiFont', 'ThaiFontBold'
                    except:
                        # Last resort: use Helvetica (won't display Thai correctly)
                        return 'Helvetica', 'Helvetica-Bold'
        
        font_regular, font_bold = setup_thai_font()
        
        buffer = BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            rightMargin=0.5*inch,
            leftMargin=0.5*inch,
            topMargin=0.75*inch,
            bottomMargin=0.75*inch
        )
        elements = []
        
        # Create custom styles
        styles = getSampleStyleSheet()
        
        title_style = ParagraphStyle(
            'ThaiTitle',
            parent=styles['Heading1'],
            fontName=font_bold,
            fontSize=18,
            textColor=colors.HexColor('#0f172a'),
            alignment=TA_CENTER,
            spaceAfter=12
        )
        
        subtitle_style = ParagraphStyle(
            'ThaiSubtitle',
            parent=styles['Normal'],
            fontName=font_regular,
            fontSize=11,
            textColor=colors.HexColor('#64748b'),
            alignment=TA_CENTER,
            spaceAfter=20
        )
        
        # Title
        title = Paragraph('รายงานสินค้าและอุปกรณ์', title_style)
        elements.append(title)
        
        # Date
        current_date = datetime.now().strftime('%d/%m/%Y %H:%M')
        subtitle = Paragraph(f'วันที่พิมพ์: {current_date}', subtitle_style)
        elements.append(subtitle)
        elements.append(Spacer(1, 0.2*inch))
        
        # Table data
        products = request.get('products', [])
        table_data = [
            ['ลำดับ', 'ชื่อสินค้า', 'รุ่น', 'Serial Number', 'เจ้าของ', 'สถานะ', 'ผู้ยืม', 'วันคืน']
        ]
        
        for idx, p in enumerate(products, 1):
            # Format return date
            return_date = ''
            if p.get('return_date'):
                try:
                    dt = datetime.fromisoformat(p['return_date'].replace('Z', '+00:00'))
                    return_date = dt.strftime('%d/%m/%Y')
                except:
                    return_date = p.get('return_date', '')
            
            table_data.append([
                str(idx),
                p.get('name') or '-',
                p.get('model') or '-',
                p.get('serial_number') or '-',
                p.get('owner') or '-',
                p.get('status') or '-',
                p.get('borrower') or '-',
                return_date or '-'
            ])
        
        # Create table
        table = Table(table_data, colWidths=[
            0.5*inch,  # No.
            1.5*inch,  # Name
            1.2*inch,  # Model
            1.2*inch,  # Serial
            1.0*inch,  # Owner
            0.8*inch,  # Status
            1.0*inch,  # Borrower
            0.9*inch   # Return Date
        ])
        
        # Table style
        table.setStyle(TableStyle([
            # Header row
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#f1f5f9')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.HexColor('#475569')),
            ('FONTNAME', (0, 0), (-1, 0), font_bold),
            ('FONTSIZE', (0, 0), (-1, 0), 9),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 8),
            ('TOPPADDING', (0, 0), (-1, 0), 8),
            
            # Data rows
            ('FONTNAME', (0, 1), (-1, -1), font_regular),
            ('FONTSIZE', (0, 1), (-1, -1), 8),
            ('TEXTCOLOR', (0, 1), (-1, -1), colors.HexColor('#334155')),
            ('ALIGN', (0, 0), (-1, -1), 'LEFT'),
            ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
            ('TOPPADDING', (0, 1), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 1), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('RIGHTPADDING', (0, 0), (-1, -1), 6),
            
            # Grid
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor('#e2e8f0')),
            ('LINEBELOW', (0, 0), (-1, 0), 2, colors.HexColor('#cbd5e1')),
            
            # Alternate row colors
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#fafafa')]),
        ]))
        
        elements.append(table)
        
        # Footer
        elements.append(Spacer(1, 0.3*inch))
        footer_text = f'จำนวนสินค้าทั้งหมด: {len(products)} รายการ'
        footer = Paragraph(footer_text, subtitle_style)
        elements.append(footer)
        
        # Build PDF
        doc.build(elements)
        buffer.seek(0)
        
        return StreamingResponse(
            buffer,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f"attachment; filename=products_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(api, host="0.0.0.0", port=8000)