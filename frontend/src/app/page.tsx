"use client"

import { useEffect, useRef, useState, useCallback } from "react"
import styles from "@/app/page.module.css"
import { X, Search, Download, Plus, Edit2, Trash2, Package, AlertCircle, CheckCircle, Clock } from "lucide-react"

// ─── Toast Types ─────────────────────────────────────────────
interface ToastItem {
  id: number
  message: string
  type: "success" | "error" | "warning"
  fadeOut?: boolean
}

// ─── Toast type → class map (static keys so bundler keeps them) ──
const TOAST_CLASS: Record<string, string> = {
  success: "toastSuccess",
  error:   "toastError",
  warning: "toastWarning",
}

// ─── Toast Component ────────────────────────────────────────
function ToastContainer({ toasts, onRemove }: { toasts: ToastItem[]; onRemove: (id: number) => void }) {
  return (
    <div className={styles.toastContainer}>
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`${styles.toast} ${styles[TOAST_CLASS[toast.type]] || ""} ${toast.fadeOut ? styles.toastFadeOut : ""}`}
        >
          <div className={styles.toastIcon}>
            {toast.type === "success" && <CheckCircle size={18} />}
            {toast.type === "error"   && <AlertCircle size={18} />}
            {toast.type === "warning" && <AlertCircle size={18} />}
          </div>
          <span className={styles.toastMessage}>{toast.message}</span>
          <button className={styles.toastClose} onClick={() => onRemove(toast.id)}>
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}

// ─── Interfaces ──────────────────────────────────────────────
interface Product {
  id: number
  name: string | null
  model: string | null
  serial_number: string | null
  description: string | null
  owner: string | null
  status: string | null
  borrowing_date: string | null
  return_date: string | null
  image_path: string | null
  borrower?: string | null
  lender?: string | null
  created_at: string
  updated_at: string
}

type ModalMode = "add" | "edit" | "delete" | "return" | null

// ─── Main Page ───────────────────────────────────────────────
export default function HomePage() {
  // Toast state
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastIdRef = useRef(0)

  const showToast = useCallback((message: string, type: "success" | "error" | "warning" = "success") => {
    const id = ++toastIdRef.current
    setToasts((prev) => [...prev, { id, message, type }])

    // หลัง 2.7 วิ เริ่ม fade-out animation
    setTimeout(() => {
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, fadeOut: true } : t)))
    }, 2700)

    // หลัง 3 วิ hard remove จริง (หลัง fade-out จบ)
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 3000)
  }, [])

  const removeToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  // ─── Data State ──────────────────────────────────────────
  const [products, setProducts] = useState<Product[]>([])
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([])
  const [searchQuery, setSearchQuery] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [dateFilter, setDateFilter] = useState("all")
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10

  // ─── Modal State ─────────────────────────────────────────
  const [modalMode, setModalMode] = useState<ModalMode>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [editingProductId, setEditingProductId] = useState<number | null>(null)
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null)
  const [returningProduct, setReturningProduct] = useState<Product | null>(null)

  const [formData, setFormData] = useState({
    name: "",
    model: "",
    serial_number: "",
    description: "",
    owner: "",
    status: "",
    borrowing_date: "",
    return_date: "",
    borrower: "",
    lender: "",
    image: null as File | null,
  })

  // ─── Fetch ───────────────────────────────────────────────
  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/products")
      if (res.ok) {
        const data = await res.json()
        setProducts(data.data || [])
      }
    } catch (error) {
      console.error("Failed to fetch products:", error)
    }
  }

  useEffect(() => {
    fetchProducts()
  }, [])

  // ─── Filter ──────────────────────────────────────────────
  useEffect(() => {
    let filtered = [...products]

    if (searchQuery) {
      filtered = filtered.filter(
        (p) =>
          p.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.model?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.serial_number?.toLowerCase().includes(searchQuery.toLowerCase()) ||
          p.owner?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    }

    if (statusFilter !== "all") {
      filtered = filtered.filter((p) => p.status === statusFilter)
    }

    if (dateFilter !== "all") {
      const now = new Date()
      filtered = filtered.filter((p) => {
        if (!p.borrowing_date) return false
        const borrowDate = new Date(p.borrowing_date)
        const diffDays = Math.floor((now.getTime() - borrowDate.getTime()) / (1000 * 60 * 60 * 24))
        switch (dateFilter) {
          case "week":
            return diffDays <= 7
          case "month":
            return diffDays <= 30
          case "overdue":
            if (!p.return_date) return false
            return new Date(p.return_date) < now
          default:
            return true
        }
      })
    }

    setFilteredProducts(filtered)
    setCurrentPage(1)
  }, [products, searchQuery, statusFilter, dateFilter])

  // ─── Stats ───────────────────────────────────────────────
  const stats = {
    total: products.length,
    installed: products.filter((p) => p.status === "Install").length,
    uninstalled: products.filter((p) => p.status === "Uninstall").length,
    borrowing: products.filter((p) => p.status === "Borrowing").length,
    overdue: products.filter((p) => {
      if (p.status !== "Borrowing" || !p.return_date) return false
      return new Date(p.return_date) < new Date()
    }).length,
  }

  // ─── Pagination ──────────────────────────────────────────
  const indexOfLastItem = currentPage * itemsPerPage
  const indexOfFirstItem = indexOfLastItem - itemsPerPage
  const currentProducts = filteredProducts.slice(indexOfFirstItem, indexOfLastItem)
  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage)

  // ─── CRUD Handlers ───────────────────────────────────────
  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault()

    const data = new FormData()
    Object.entries(formData).forEach(([key, value]) => {
      if (value && key !== "image") {
        data.append(key, value as string)
      }
    })
    if (formData.image) {
      data.append("image", formData.image)
    }

    try {
      const url = modalMode === "edit" ? `/api/products/${editingProductId}` : "/api/products"
      const method = modalMode === "edit" ? "PUT" : "POST"

      const res = await fetch(url, { method, body: data })
      const resdata = await res.json()

      if (!res.ok) throw new Error(resdata.error || "Operation failed")

      showToast(modalMode === "edit" ? "แก้ไขสินค้าสำเร็จ" : "เพิ่มสินค้าสำเร็จ", "success")
      closeModal()
      fetchProducts()
    } catch (error) {
      showToast("เกิดข้อผิดพลาด: " + error, "error")
    }
  }

  const handleDeleteProduct = async () => {
    if (!deletingProduct) return
    try {
      const res = await fetch(`/api/products/${deletingProduct.id}`, { method: "DELETE" })
      if (!res.ok) throw new Error("Delete failed")

      showToast("ลบสินค้าสำเร็จ", "success")
      closeModal()
      fetchProducts()
    } catch (error) {
      showToast("เกิดข้อผิดพลาดในการลบ", "error")
    }
  }

  const handleReturnProduct = (product: Product) => {
    if (!product.id) {
      showToast("ไม่พบ ID ของสินค้า", "error")
      return
    }
    setModalMode("return")
    setReturningProduct(product)
  }

  const confirmReturnProduct = async () => {
    if (!returningProduct) return

    try {
      const data = new FormData()
      data.append("name", returningProduct.name || "")
      data.append("model", returningProduct.model || "")
      data.append("serial_number", returningProduct.serial_number || "")
      data.append("description", returningProduct.description || "")
      data.append("owner", returningProduct.owner || "")
      data.append("status", "Uninstall")
      data.append("borrowing_date", "")
      data.append("return_date", "")
      data.append("borrower", "")
      data.append("lender", "")

      const res = await fetch(`/api/products/${returningProduct.id}`, { method: "PUT", body: data })
      const resdata = await res.json()

      if (!res.ok) throw new Error(resdata.error || "Return failed")

      showToast("คืนสินค้าสำเร็จ", "success")
      closeModal()
      fetchProducts()
    } catch (error) {
      showToast("เกิดข้อผิดพลาดในการคืนสินค้า: " + error, "error")
    }
  }

  // ─── Modal Helpers ───────────────────────────────────────
  const openEditModal = (product: Product) => {
    setModalMode("edit")
    setEditingProductId(product.id)
    setFormData({
      name: product.name || "",
      model: product.model || "",
      serial_number: product.serial_number || "",
      description: product.description || "",
      owner: product.owner || "",
      status: product.status || "",
      borrowing_date: product.borrowing_date ? new Date(product.borrowing_date).toISOString().slice(0, 16) : "",
      return_date: product.return_date ? new Date(product.return_date).toISOString().slice(0, 16) : "",
      borrower: product.borrower || "",
      lender: product.lender || "",
      image: null,
    })
    if (product.image_path) setPreview(product.image_path)
  }

  const openDeleteModal = (product: Product) => {
    setModalMode("delete")
    setDeletingProduct(product)
  }

  const closeModal = () => {
    setModalMode(null)
    setEditingProductId(null)
    setDeletingProduct(null)
    setReturningProduct(null)
    setFormData({
      name: "",
      model: "",
      serial_number: "",
      description: "",
      owner: "",
      status: "",
      borrowing_date: "",
      return_date: "",
      borrower: "",
      lender: "",
      image: null,
    })
    setPreview(null)
  }

  // ─── Form Handlers ───────────────────────────────────────
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setFormData((prev) => ({ ...prev, image: file }))
      const reader = new FileReader()
      reader.onloadend = () => setPreview(reader.result as string)
      reader.readAsDataURL(file)
    }
  }

  const removeImage = () => {
    setFormData((prev) => ({ ...prev, image: null }))
    setPreview(null)
  }

  // ─── Export ──────────────────────────────────────────────
  const exportToCSV = () => {
    const headers = ["ชื่อสินค้า", "Model", "Serial Number", "คำอธิบาย", "เจ้าของ", "สถานะ", "วันยืม", "วันคืน", "ผู้ยืม", "ผู้ให้ยืม"]
    const rows = filteredProducts.map((p) => [
      p.name || "",
      p.model || "",
      p.serial_number || "",
      p.description || "",
      p.owner || "",
      p.status || "",
      p.borrowing_date ? new Date(p.borrowing_date).toLocaleDateString("th-TH") : "",
      p.return_date ? new Date(p.return_date).toLocaleDateString("th-TH") : "",
      p.borrower || "",
      p.lender || "",
    ])
    const csvContent = ["\uFEFF" + headers.join(","), ...rows.map((row) => row.map((cell) => `"${cell}"`).join(","))].join("\n")
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(blob)
    link.download = `products_${new Date().toISOString().split("T")[0]}.csv`
    link.click()
  }

  const exportToPDF = async () => {
    try {
      const res = await fetch("/api/exports/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ products: filteredProducts }),
      })
      if (!res.ok) throw new Error("PDF export failed")
      const blob = await res.blob()
      const link = document.createElement("a")
      link.href = URL.createObjectURL(blob)
      link.download = `products_${new Date().toISOString().split("T")[0]}.pdf`
      link.click()
    } catch (error) {
      showToast("เกิดข้อผิดพลาดในการ Export PDF", "error")
    }
  }

  // ─── Helpers ─────────────────────────────────────────────
  const isOverdue = (returnDate: string | null) => {
    if (!returnDate) return false
    return new Date(returnDate) < new Date()
  }

  const isBorrowingStatus = formData.status === "Borrowing"

  // ─── Render ──────────────────────────────────────────────
  return (
    <div className={styles.homeContainer}>
      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onRemove={removeToast} />

      {/* Header */}
      <div className={styles.header}>
        <div className={styles.headerLeft}>
          <div className={styles.titleWrapper}>
            <h1 className={styles.title}>Stock Control</h1>
          </div>
          <p className={styles.subtitle}>จัดการสินค้าและอุปกรณ์</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className={styles.statsGrid}>
        <div className={`${styles.statCard} ${styles.statTotal}`}>
          <div className={styles.statIcon}>
            <Package />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>สินค้าทั้งหมด</p>
            <p className={styles.statValue}>{stats.total}</p>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statInstalled}`}>
          <div className={styles.statIcon}>
            <CheckCircle />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>ติดตั้งแล้ว</p>
            <p className={styles.statValue}>{stats.installed}</p>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statBorrowing}`}>
          <div className={styles.statIcon}>
            <Clock />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>กำลังยืม</p>
            <p className={styles.statValue}>{stats.borrowing}</p>
          </div>
        </div>

        <div className={`${styles.statCard} ${styles.statOverdue}`}>
          <div className={styles.statIcon}>
            <AlertCircle />
          </div>
          <div className={styles.statContent}>
            <p className={styles.statLabel}>เกินกำหนดคืน</p>
            <p className={styles.statValue}>{stats.overdue}</p>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className={styles.content}>
        {/* Search and Filter Bar */}
        <div className={styles.controlBar}>
          <div className={styles.searchGroup}>
            <div className={styles.searchBox}>
              <Search className={styles.searchIcon} />
              <input
                type="text"
                placeholder="ค้นหาสินค้า, Model, Serial Number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className={styles.searchInput}
              />
            </div>

            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={styles.filterSelect}>
              <option value="all">สถานะทั้งหมด</option>
              <option value="Install">Install</option>
              <option value="Uninstall">Uninstall</option>
              <option value="Borrowing">Borrowing</option>
            </select>

            <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className={styles.filterSelect}>
              <option value="all">ช่วงเวลาทั้งหมด</option>
              <option value="week">7 วันล่าสุด</option>
              <option value="month">30 วันล่าสุด</option>
              <option value="overdue">เกินกำหนดคืน</option>
            </select>
          </div>

          <div className={styles.actionButtons}>
            <button onClick={exportToCSV} className={styles.exportButton}>
              <Download size={18} />
              CSV
            </button>
            <button onClick={exportToPDF} className={styles.exportButton}>
              <Download size={18} />
              PDF
            </button>
            <button onClick={() => setModalMode("add")} className={styles.addButton}>
              <Plus size={18} />
              เพิ่มสินค้า
            </button>
          </div>
        </div>

        {/* Products Table — scroll wrapper */}
        <div className={styles.tableWrapper}>
          <table className={styles.productsTable}>
            <thead>
              <tr>
                <th>รูปภาพ</th>
                <th>ชื่อสินค้า</th>
                <th>Model</th>
                <th>Serial Number</th>
                <th>เจ้าของ</th>
                <th>สถานะ</th>
                <th>ผู้ยืม</th>
                <th>วันคืน</th>
                <th>การจัดการ</th>
              </tr>
            </thead>
            <tbody>
              {currentProducts.map((product) => (
                <tr key={product.id} className={isOverdue(product.return_date) && product.status === "Borrowing" ? styles.overdueRow : ""}>
                  <td>
                    <div className={styles.tableImage}>
                      {product.image_path ? (
                        <img src={product.image_path} alt={product.name || "Product"} />
                      ) : (
                        <div className={styles.noImageSmall}>
                          <Package size={24} />
                        </div>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className={styles.productNameCell}>
                      {product.name || "ไม่มีชื่อ"}
                      {product.status === "Borrowing" && isOverdue(product.return_date) && <span className={styles.overdueTag}>เกินกำหนด</span>}
                    </div>
                  </td>
                  <td>{product.model || "-"}</td>
                  <td>
                    <span className={styles.serialNumber}>{product.serial_number || "-"}</span>
                  </td>
                  <td>{product.owner || "-"}</td>
                  <td>
                    <span className={`${styles.statusBadge} ${styles[`status${product.status}`]}`}>{product.status || "ไม่ระบุ"}</span>
                  </td>
                  <td>{product.borrower || "-"}</td>
                  <td>
                    {product.return_date ? (
                      <span className={isOverdue(product.return_date) && product.status === "Borrowing" ? styles.overdueDate : ""}>
                        {new Date(product.return_date).toLocaleDateString("th-TH")}
                      </span>
                    ) : (
                      "-"
                    )}
                  </td>
                  <td>
                    <div className={styles.tableActions}>
                      {product.status === "Borrowing" && (
                        <button onClick={() => handleReturnProduct(product)} className={styles.returnBtnSmall} title="คืนสินค้า">
                          <CheckCircle size={16} />
                        </button>
                      )}
                      <button onClick={() => openEditModal(product)} className={styles.editBtnSmall} title="แก้ไข">
                        <Edit2 size={16} />
                      </button>
                      <button onClick={() => openDeleteModal(product)} className={styles.deleteBtnSmall} title="ลบ">
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {currentProducts.length === 0 && (
            <div className={styles.emptyState}>
              <Package size={64} />
              <p>ไม่พบข้อมูลสินค้า</p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className={styles.pagination}>
            <button onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))} disabled={currentPage === 1} className={styles.paginationBtn}>
              ก่อนหน้า
            </button>
            <div className={styles.paginationPages}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                <button key={page} onClick={() => setCurrentPage(page)} className={`${styles.paginationPage} ${currentPage === page ? styles.active : ""}`}>
                  {page}
                </button>
              ))}
            </div>
            <button onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))} disabled={currentPage === totalPages} className={styles.paginationBtn}>
              ถัดไป
            </button>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {(modalMode === "add" || modalMode === "edit") && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h2>{modalMode === "add" ? "เพิ่มสินค้าใหม่" : "แก้ไขข้อมูลสินค้า"}</h2>
              <button onClick={closeModal} className={styles.closeBtn}>
                <X />
              </button>
            </div>

            <form className={styles.addProductForm} onSubmit={handleAddProduct}>
              <div className={styles.formGroup}>
                <div className={styles.imageUploadContainer}>
                  {preview ? (
                    <div className={styles.imagePreview}>
                      <img src={preview} alt="Preview" />
                      <button type="button" onClick={removeImage} className={styles.removeImageButton}>
                        <X />
                      </button>
                    </div>
                  ) : (
                    <label className={styles.uploadLabel}>
                      <input type="file" accept="image/*" onChange={handleImageChange} className={styles.fileInput} />
                      <Package size={32} />
                      <span>คลิกเพื่อเลือกรูปภาพ</span>
                    </label>
                  )}
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>ชื่อสินค้า *</label>
                  <input type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="ชื่อสินค้า" required />
                </div>
                <div className={styles.formGroup}>
                  <label>Model</label>
                  <input type="text" name="model" value={formData.model} onChange={handleInputChange} placeholder="Model" />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label>Serial Number</label>
                <input type="text" name="serial_number" value={formData.serial_number} onChange={handleInputChange} placeholder="Serial Number" />
              </div>

              <div className={styles.formGroup}>
                <label>คำอธิบาย</label>
                <textarea name="description" value={formData.description} onChange={handleInputChange} placeholder="คำอธิบายสินค้า" rows={3} />
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label>เจ้าของ</label>
                  <input type="text" name="owner" value={formData.owner} onChange={handleInputChange} placeholder="เจ้าของ" />
                </div>
                <div className={styles.formGroup}>
                  <label>สถานะ *</label>
                  <select name="status" value={formData.status} onChange={handleInputChange} required>
                    <option value="">เลือกสถานะ</option>
                    <option value="Install">Install</option>
                    <option value="Uninstall">Uninstall</option>
                    <option value="Borrowing">Borrowing</option>
                  </select>
                </div>
              </div>

              {isBorrowingStatus && (
                <div className={styles.borrowingSection}>
                  <h3 className={styles.sectionTitle}>ข้อมูลการยืม</h3>
                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label>ผู้ยืม *</label>
                      <input type="text" name="borrower" value={formData.borrower} onChange={handleInputChange} placeholder="ชื่อผู้ยืม" required={isBorrowingStatus} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>ผู้ให้ยืม *</label>
                      <input type="text" name="lender" value={formData.lender} onChange={handleInputChange} placeholder="ชื่อผู้ให้ยืม" required={isBorrowingStatus} />
                    </div>
                  </div>
                  <div className={styles.formRow}>
                    <div className={styles.formGroup}>
                      <label>วันที่ยืม *</label>
                      <input type="datetime-local" name="borrowing_date" value={formData.borrowing_date} onChange={handleInputChange} required={isBorrowingStatus} />
                    </div>
                    <div className={styles.formGroup}>
                      <label>วันที่คืน *</label>
                      <input type="datetime-local" name="return_date" value={formData.return_date} onChange={handleInputChange} required={isBorrowingStatus} />
                    </div>
                  </div>
                </div>
              )}

              <div className={styles.formActions}>
                <button type="button" className={styles.cancelButton} onClick={closeModal}>
                  ยกเลิก
                </button>
                <button type="submit" className={styles.submitButton}>
                  {modalMode === "add" ? "เพิ่มสินค้า" : "บันทึกการแก้ไข"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {modalMode === "delete" && deletingProduct && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.deleteModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.deleteIcon}>
              <AlertCircle size={48} />
            </div>
            <h2>ยืนยันการลบสินค้า</h2>
            <p>
              คุณต้องการลบสินค้า <strong>{deletingProduct.name}</strong> ใช่หรือไม่?
            </p>
            <p className={styles.deleteWarning}>การดำเนินการนี้ไม่สามารถย้อนกลับได้</p>
            <div className={styles.deleteActions}>
              <button onClick={closeModal} className={styles.cancelButton}>
                ยกเลิก
              </button>
              <button onClick={handleDeleteProduct} className={styles.confirmDeleteButton}>
                ยืนยันการลบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Return Confirmation Modal */}
      {modalMode === "return" && returningProduct && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div className={styles.returnModal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.returnIcon}>
              <CheckCircle size={48} />
            </div>
            <h2>ยืนยันการคืนสินค้า</h2>
            <p>
              คุณต้องการคืนสินค้า <strong>{returningProduct.name}</strong> ใช่หรือไม่?
            </p>
            {returningProduct.borrower && (
              <p className={styles.returnDetail}>ผู้ยืม: <strong>{returningProduct.borrower}</strong></p>
            )}
            <p className={styles.returnWarning}>สถานะจะเปลี่ยนเป็น Uninstall และข้อมูลการยืมจะถูกล้าง</p>
            <div className={styles.returnActions}>
              <button onClick={closeModal} className={styles.cancelButton}>
                ยกเลิก
              </button>
              <button onClick={confirmReturnProduct} className={styles.confirmReturnButton}>
                ยืนยันการคืน
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}