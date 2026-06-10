from datetime import datetime
from typing import Optional
from sqlmodel import Column, Field, SQLModel, Text, func
from sqlalchemy import TIMESTAMP

class ProductModel(SQLModel, table=True):
    __tablename__ = "products"

    id: Optional[int] = Field(default=None, primary_key=True)
    name: Optional[str] = Field(default=None, sa_column=Column(Text))
    model: Optional[str] = Field(default=None, sa_column=Column(Text))
    serial_number: Optional[str] = Field(default=None, sa_column=Column(Text))
    description: Optional[str] = Field(default=None, sa_column=Column(Text))
    owner: Optional[str] = Field(default=None, sa_column=Column(Text))
    image_path: Optional[str] = Field(default=None, sa_column=Column(Text))
    status: Optional[str] = Field(default=None, sa_column=Column(Text))
    
    # Borrowing fields
    borrower: Optional[str] = Field(default=None, sa_column=Column(Text))
    lender: Optional[str] = Field(default=None, sa_column=Column(Text))
    borrowing_date: Optional[datetime] = Field(
        default=None,
        sa_column=Column(TIMESTAMP(timezone=True))
    )
    return_date: Optional[datetime] = Field(
        default=None,
        sa_column=Column(TIMESTAMP(timezone=True))
    )
    
    created_at: datetime = Field(
        sa_column=Column(
            TIMESTAMP(timezone=True),
            server_default=func.now(),
            nullable=False
        )
    )
    updated_at: datetime = Field(
        sa_column=Column(
            TIMESTAMP(timezone=True),
            server_default=func.now(),
            onupdate=func.now(),
            nullable=False
        )
    )