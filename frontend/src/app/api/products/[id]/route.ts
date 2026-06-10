import { NextRequest, NextResponse } from 'next/server'

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL


// PUT /api/products/[id] - Update product
export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const formData = await request.formData()
    const { id: productId } = await context.params

    console.log('Updating product ID:', productId)

    if (!productId || productId === 'undefined') {
      return NextResponse.json(
        { error: 'Invalid product ID' },
        { status: 422 }
      )
    }

    const response = await fetch(`${BACKEND_URL}/products/${productId}`, {
      method: 'PUT',
      body: formData,
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.detail || 'Failed to update product')
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error('Error updating product:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to update product' },
      { status: 500 }
    )
  }
}

// DELETE /api/products/[id] - Delete product
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id: productId } = await context.params

    console.log('Deleting product ID:', productId)

    if (!productId || productId === 'undefined') {
      return NextResponse.json(
        { error: 'Invalid product ID' },
        { status: 422 }
      )
    }

    const response = await fetch(`${BACKEND_URL}/products/${productId}`, {
      method: 'DELETE',
    })

    if (!response.ok) {
      const errorData = await response.json()
      throw new Error(errorData.detail || 'Failed to delete product')
    }

    const data = await response.json()
    return NextResponse.json(data)
  } catch (error) {
    console.error('Error deleting product:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to delete product' },
      { status: 500 }
    )
  }
}