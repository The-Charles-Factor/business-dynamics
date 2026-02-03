import React, { useState, useEffect, useRef, useMemo } from 'react';
import ProductCard from '../components/common/ProductCard';
import SearchBar from '../components/ui/SearchBar';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import StatsCard from '../components/ui/StatsCard';
import { useProducts } from '../hooks/useProducts';
import { validateProduct } from '../utils/validators';
import { formatCurrency } from '../utils/formatters';
import { 
  Package, 
  Download, 
  Upload, 
  Plus, 
  Grid, 
  List, 
  AlertTriangle,
  BarChart3,
  DollarSign,
  Filter,
  Trash2,
  Edit2,
  Save,
  RefreshCw,
  Search,
  CheckCircle,
  Printer,
  X,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  ShoppingCart,
  Database,
  Layers,
  Hash,
  Tag
} from 'lucide-react';

const Products = () => {
  const {
    products,
    loading,
    searchTerm,
    setSearchTerm,
    selectedCategory,
    setSelectedCategory,
    getCategories,
    addProduct,
    updateProduct,
    deleteProduct,
    getLowStockProducts
  } = useProducts();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSuccessAlert, setShowSuccessAlert] = useState(false);
  const [alertMessage, setAlertMessage] = useState('');
  const [editingProduct, setEditingProduct] = useState(null);
  const [productForm, setProductForm] = useState({
    name: '',
    code: '',
    description: '',
    category: '',
    costPrice: '',
    sellingPrice: '',
    stockQuantity: '',
    minStockLevel: '10',
    supplier: '',
    barcode: '',
    plu: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [viewMode, setViewMode] = useState('list'); // Default to list view
  const [bulkAction, setBulkAction] = useState('');
  const [selectedProducts, setSelectedProducts] = useState(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [showQuickStats, setShowQuickStats] = useState(true);
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [showCategoryInput, setShowCategoryInput] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [expandedSections, setExpandedSections] = useState({
    basic: true,
    pricing: true,
    additional: true
  });
  const fileInputRef = useRef(null);
  const formRef = useRef(null);

  const categories = getCategories();
  const lowStockProducts = getLowStockProducts();
  
  // Calculate out of stock products
  const outOfStockProducts = useMemo(() => 
    products.filter(p => p.stockQuantity === 0),
    [products]
  );

  // Calculate inventory metrics
  const inventoryValue = useMemo(() => 
    products.reduce((sum, product) => 
      sum + (product.costPrice * product.stockQuantity), 0
    ), [products]
  );

  const potentialProfit = useMemo(() => 
    products.reduce((sum, product) => 
      sum + ((product.sellingPrice - product.costPrice) * product.stockQuantity), 0
    ), [products]
  );

  const avgProfitMargin = useMemo(() => 
    products.length > 0 
      ? products.reduce((sum, p) => sum + ((p.sellingPrice - p.costPrice) / p.sellingPrice * 100), 0) / products.length 
      : 0, [products]
  );

  // Save products to storage
  useEffect(() => {
    if (products.length > 0 && !loading) {
      try {
        localStorage.setItem('pos_products', JSON.stringify(products));
        sessionStorage.setItem('pos_products', JSON.stringify(products));
      } catch (error) {
        console.error('Error saving products:', error);
      }
    }
  }, [products, loading]);

  // Auto-save form data
  useEffect(() => {
    if (showAddModal && formRef.current) {
      const saveFormData = () => {
        const formData = { productForm, editingProduct: editingProduct?.id || null };
        sessionStorage.setItem('pos_product_form_draft', JSON.stringify(formData));
      };
      
      const timer = setTimeout(saveFormData, 1000);
      return () => clearTimeout(timer);
    }
  }, [productForm, showAddModal, editingProduct]);

  // Clear form draft
  const clearDraft = () => {
    sessionStorage.removeItem('pos_product_form_draft');
  };

  // Alert system
  const showAlert = (message) => {
    setAlertMessage(message);
    setShowSuccessAlert(true);
    setTimeout(() => setShowSuccessAlert(false), 3000);
  };

  // Reset form with mobile-friendly handling
  const resetForm = () => {
    setProductForm({
      name: '',
      code: '',
      description: '',
      category: '',
      costPrice: '',
      sellingPrice: '',
      stockQuantity: '',
      minStockLevel: '10',
      supplier: '',
      barcode: '',
      plu: ''
    });
    setFormErrors({});
    setEditingProduct(null);
    setNewCategoryInput('');
    setShowCategoryInput(false);
    clearDraft();
    // Scroll to top on mobile when closing form
    if (window.innerWidth < 768) {
      window.scrollTo(0, 0);
    }
  };

  // Edit product handler
  const handleEdit = (product) => {
    setEditingProduct(product);
    setProductForm({
      name: product.name,
      code: product.code,
      description: product.description || '',
      category: product.category,
      costPrice: product.costPrice,
      sellingPrice: product.sellingPrice,
      stockQuantity: product.stockQuantity,
      minStockLevel: product.minStockLevel || '10',
      supplier: product.supplier || '',
      barcode: product.barcode || '',
      plu: product.plu || ''
    });
    setShowAddModal(true);
  };

  // Delete handlers
  const handleDelete = (product) => {
    setEditingProduct(product);
    setShowDeleteDialog(true);
  };

  const confirmDelete = async () => {
    if (editingProduct) {
      setIsSaving(true);
      try {
        await deleteProduct(editingProduct.id);
        showAlert(`Product "${editingProduct.name}" deleted`);
      } catch (error) {
        showAlert('Error deleting product');
      } finally {
        setIsSaving(false);
        setShowDeleteDialog(false);
        setEditingProduct(null);
      }
    }
  };

  // Generate product code
  const generateProductCode = () => {
    const prefix = 'PROD';
    const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${randomNum}`;
  };

  // Handle category input
  const handleCategoryChange = (value) => {
    if (value === 'new') {
      setShowCategoryInput(true);
      handleInputChange('category', '');
    } else {
      setShowCategoryInput(false);
      handleInputChange('category', value);
    }
  };

  // Add new category
  const handleAddNewCategory = () => {
    if (newCategoryInput.trim()) {
      // Add to categories list
      handleInputChange('category', newCategoryInput.trim());
      setNewCategoryInput('');
      setShowCategoryInput(false);
    }
  };

  // Form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);

    const productData = {
      ...productForm,
      costPrice: parseFloat(productForm.costPrice) || 0,
      sellingPrice: parseFloat(productForm.sellingPrice) || 0,
      stockQuantity: parseInt(productForm.stockQuantity) || 0,
      minStockLevel: parseInt(productForm.minStockLevel) || 10,
      isActive: true,
      createdAt: editingProduct ? editingProduct.createdAt : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Generate code if empty
    if (!productData.code.trim()) {
      productData.code = generateProductCode();
    }

    const validation = validateProduct(productData);
    
    if (!validation.isValid) {
      setFormErrors(validation.errors);
      setIsSaving(false);
      return;
    }

    try {
      if (editingProduct) {
        await updateProduct(editingProduct.id, productData);
        showAlert(`Updated "${productData.name}"`);
      } else {
        await addProduct({
          ...productData,
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
          profitMargin: ((productData.sellingPrice - productData.costPrice) / productData.sellingPrice) * 100
        });
        showAlert(`Added "${productData.name}"`);
      }

      resetForm();
      setShowAddModal(false);
    } catch (error) {
      showAlert('Error saving product');
    } finally {
      setIsSaving(false);
    }
  };

  const handleInputChange = (field, value) => {
    setProductForm(prev => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // Bulk actions
  const handleBulkAction = async () => {
    if (bulkAction === 'delete' && selectedProducts.size > 0) {
      setIsSaving(true);
      try {
        const promises = Array.from(selectedProducts).map(productId => 
          deleteProduct(productId)
        );
        await Promise.all(promises);
        showAlert(`${selectedProducts.size} products deleted`);
        setSelectedProducts(new Set());
        setBulkAction('');
      } catch (error) {
        showAlert('Error deleting products');
      } finally {
        setIsSaving(false);
      }
    }
  };

  // Product selection
  const toggleProductSelection = (productId) => {
    const newSelected = new Set(selectedProducts);
    if (newSelected.has(productId)) {
      newSelected.delete(productId);
    } else {
      newSelected.add(productId);
    }
    setSelectedProducts(newSelected);
  };

  const selectAllProducts = () => {
    if (selectedProducts.size === products.length && products.length > 0) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(products.map(p => p.id)));
    }
  };

  // Export products
  const exportProducts = () => {
    try {
      const exportData = products.map(product => ({
        name: product.name,
        code: product.code,
        category: product.category,
        costPrice: product.costPrice,
        sellingPrice: product.sellingPrice,
        stockQuantity: product.stockQuantity
      }));

      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `products-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      showAlert('Exported successfully');
    } catch (error) {
      showAlert('Error exporting');
    }
  };

  // Import products
  const importProducts = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setIsSaving(true);
    setImportProgress(0);

    try {
      const text = await file.text();
      const importedProducts = JSON.parse(text);
      
      if (!Array.isArray(importedProducts)) {
        throw new Error('Invalid format');
      }

      let successCount = 0;
      const total = importedProducts.length;

      for (let i = 0; i < total; i++) {
        const product = importedProducts[i];
        
        if (product.name && product.code) {
          await addProduct({
            ...product,
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });
          successCount++;
        }

        setImportProgress(Math.round(((i + 1) / total) * 100));
      }

      setShowImportModal(false);
      showAlert(`Imported ${successCount} of ${total} products`);
      
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      showAlert('Import failed: Invalid file');
    } finally {
      setIsSaving(false);
      setImportProgress(0);
    }
  };

  // Calculate profit margin
  const calculateProfit = () => {
    const cost = parseFloat(productForm.costPrice) || 0;
    const selling = parseFloat(productForm.sellingPrice) || 0;
    if (selling > 0) {
      return ((selling - cost) / selling * 100).toFixed(1);
    }
    return '0.0';
  };

  // Quick add
  const quickAddProduct = (category) => {
    setProductForm(prev => ({
      ...prev,
      category,
      code: generateProductCode()
    }));
    setShowAddModal(true);
  };

  // Sorting
  const sortedProducts = useMemo(() => {
    return [...products].sort((a, b) => {
      let aVal, bVal;
      
      switch (sortBy) {
        case 'name':
          aVal = a.name.toLowerCase();
          bVal = b.name.toLowerCase();
          break;
        case 'stock':
          aVal = a.stockQuantity;
          bVal = b.stockQuantity;
          break;
        case 'price':
          aVal = a.sellingPrice;
          bVal = b.sellingPrice;
          break;
        case 'category':
          aVal = a.category.toLowerCase();
          bVal = b.category.toLowerCase();
          break;
        default:
          return 0;
      }
      
      return sortOrder === 'asc' 
        ? aVal > bVal ? 1 : -1
        : aVal < bVal ? 1 : -1;
    });
  }, [products, sortBy, sortOrder]);

  // Print out of stock report
  const printOutOfStockReport = () => {
    setIsPrinting(true);
    const printWindow = window.open('', '_blank');
    
    const printContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Out of Stock Report - ${new Date().toLocaleDateString()}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 10px; }
          .title { font-size: 24px; font-weight: bold; margin: 0; }
          .subtitle { color: #666; margin: 5px 0 20px 0; }
          .timestamp { color: #999; font-size: 12px; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th { background-color: #f5f5f5; text-align: left; padding: 12px 8px; border-bottom: 2px solid #ddd; font-weight: 600; }
          td { padding: 10px 8px; border-bottom: 1px solid #eee; }
          .status { color: #dc2626; font-weight: bold; }
          .summary { margin-top: 30px; padding: 15px; background-color: #f8f9fa; border-radius: 4px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1 class="title">Out of Stock Report</h1>
          <div class="subtitle">Inventory Management System</div>
          <div class="timestamp">Generated: ${new Date().toLocaleString()}</div>
        </div>
        
        <div class="summary">
          <strong>Summary:</strong> ${outOfStockProducts.length} products out of stock
        </div>
        
        <table>
          <thead>
            <tr>
              <th>#</th>
              <th>Product Name</th>
              <th>Product Code</th>
              <th>Category</th>
              <th>Selling Price</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            ${outOfStockProducts.map((product, index) => `
              <tr>
                <td>${index + 1}</td>
                <td>${product.name}</td>
                <td><strong>${product.code}</strong></td>
                <td>${product.category}</td>
                <td>${formatCurrency(product.sellingPrice)}</td>
                <td class="status">OUT OF STOCK</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
        
        <div style="margin-top: 40px; font-size: 12px; color: #999; text-align: center;">
          Report ID: ${Date.now()}<br>
          Total Products in System: ${products.length}
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
      setIsPrinting(false);
      showAlert('Report generated');
    }, 500);
  };

  // Toggle section expansion
  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // Loading state
  if (loading && products.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <LoadingSpinner text="Loading inventory..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      {/* Success Alert */}
      {showSuccessAlert && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center max-w-md">
            <CheckCircle className="w-5 h-5 mr-2 flex-shrink-0" />
            <span className="text-sm">{alertMessage}</span>
          </div>
        </div>
      )}

      {/* Header Section - Minimalist */}
      <div className="mb-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
          <div className="mb-4 md:mb-0">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gray-900 rounded-lg">
                <Package className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-gray-900 tracking-tight">
                  Inventory
                </h1>
                <p className="text-xs md:text-sm text-gray-500 mt-1">
                  {products.length} items • ${formatCurrency(inventoryValue)} value
                </p>
              </div>
            </div>
          </div>
          
          <div className="flex flex-wrap gap-2">
            {outOfStockProducts.length > 0 && (
              <button
                onClick={printOutOfStockReport}
                disabled={isPrinting}
                className="flex items-center px-3 py-2 text-xs md:text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-900 transition-colors disabled:opacity-50"
              >
                <Printer className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
                <span className="hidden md:inline">Print OOS</span>
                <span className="md:hidden">OOS</span>
              </button>
            )}
            <button
              onClick={exportProducts}
              disabled={products.length === 0}
              className="flex items-center px-3 py-2 text-xs md:text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              <Download className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
              <span className="hidden md:inline">Export</span>
            </button>
            <button
              onClick={() => setShowImportModal(true)}
              className="flex items-center px-3 py-2 text-xs md:text-sm bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <Upload className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
              <span className="hidden md:inline">Import</span>
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center px-3 py-2 text-xs md:text-sm bg-gray-900 text-white rounded-lg hover:bg-black transition-colors"
            >
              <Plus className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" />
              <span className="hidden md:inline">Add Product</span>
              <span className="md:hidden">Add</span>
            </button>
          </div>
        </div>

        {/* Stats Section */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
          <div className="bg-white p-3 md:p-4 rounded-lg border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-gray-500">Total Items</p>
                <p className="text-lg md:text-xl font-semibold text-gray-900 mt-1">
                  {products.length}
                </p>
              </div>
              <div className="p-2 bg-blue-50 rounded-lg">
                <Package className="w-4 h-4 md:w-5 md:h-5 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-3 md:p-4 rounded-lg border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-gray-500">Stock Value</p>
                <p className="text-lg md:text-xl font-semibold text-gray-900 mt-1">
                  {formatCurrency(inventoryValue)}
                </p>
              </div>
              <div className="p-2 bg-green-50 rounded-lg">
                <DollarSign className="w-4 h-4 md:w-5 md:h-5 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-3 md:p-4 rounded-lg border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-gray-500">Out of Stock</p>
                <p className="text-lg md:text-xl font-semibold text-gray-900 mt-1">
                  {outOfStockProducts.length}
                </p>
              </div>
              <div className="p-2 bg-red-50 rounded-lg">
                <AlertTriangle className="w-4 h-4 md:w-5 md:h-5 text-red-600" />
              </div>
            </div>
          </div>

          <div className="bg-white p-3 md:p-4 rounded-lg border border-gray-200 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs md:text-sm text-gray-500">Avg Margin</p>
                <p className="text-lg md:text-xl font-semibold text-gray-900 mt-1">
                  {avgProfitMargin.toFixed(1)}%
                </p>
              </div>
              <div className="p-2 bg-purple-50 rounded-lg">
                <BarChart3 className="w-4 h-4 md:w-5 md:h-5 text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Stock Alerts */}
        {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
          <div className="mb-6">
            <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between mb-4">
                <h3 className="text-sm md:text-base font-semibold text-gray-900 mb-2 md:mb-0">
                  Stock Alerts
                </h3>
                <div className="flex space-x-2">
                  {outOfStockProducts.length > 0 && (
                    <button
                      onClick={printOutOfStockReport}
                      disabled={isPrinting}
                      className="flex items-center px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                    >
                      <Printer className="w-3 h-3 mr-1" />
                      Print OOS List
                    </button>
                  )}
                </div>
              </div>
              
              {outOfStockProducts.length > 0 && (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="text-xs font-medium text-red-700 flex items-center">
                      <span className="w-2 h-2 bg-red-600 rounded-full mr-2"></span>
                      Out of Stock ({outOfStockProducts.length})
                    </h4>
                    <span className="text-xs text-gray-500">Requires urgent restocking</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-red-50">
                          <th className="text-left p-2 text-red-700 font-medium">Product</th>
                          <th className="text-left p-2 text-red-700 font-medium">Code</th>
                          <th className="text-left p-2 text-red-700 font-medium">Category</th>
                          <th className="text-left p-2 text-red-700 font-medium">Price</th>
                          <th className="text-left p-2 text-red-700 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {outOfStockProducts.slice(0, 5).map(product => (
                          <tr key={product.id} className="border-b border-gray-100 hover:bg-red-50">
                            <td className="p-2 text-gray-900">{product.name}</td>
                            <td className="p-2 font-medium">{product.code}</td>
                            <td className="p-2">
                              <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs">
                                {product.category}
                              </span>
                            </td>
                            <td className="p-2 font-medium">
                              {formatCurrency(product.sellingPrice)}
                            </td>
                            <td className="p-2">
                              <span className="bg-red-100 text-red-700 px-2 py-1 rounded text-xs font-medium">
                                Out of Stock
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {outOfStockProducts.length > 5 && (
                    <div className="text-right mt-2">
                      <button className="text-xs text-blue-600 hover:text-blue-800">
                        + {outOfStockProducts.length - 5} more items
                      </button>
                    </div>
                  )}
                </div>
              )}

              {lowStockProducts.length > 0 && (
                <div>
                  <h4 className="text-xs font-medium text-amber-700 mb-2 flex items-center">
                    <span className="w-2 h-2 bg-amber-500 rounded-full mr-2"></span>
                    Low Stock ({lowStockProducts.length})
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {lowStockProducts.slice(0, 6).map(product => (
                      <div key={product.id} className="bg-amber-50 border border-amber-200 rounded-lg p-2 text-xs">
                        <div className="font-medium text-amber-900">{product.name}</div>
                        <div className="text-amber-700">
                          {product.stockQuantity} left (min: {product.minStockLevel})
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6 shadow-sm">
        <div className="flex flex-col space-y-4">
          <div className="flex flex-col md:flex-row md:items-center space-y-3 md:space-y-0 md:space-x-3">
            <div className="flex-1">
              <SearchBar
                onSearch={setSearchTerm}
                placeholder="Search products..."
                value={searchTerm}
                className="w-full text-sm"
                icon={<Search className="w-4 h-4" />}
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-400"
              >
                <option value="all">All Categories</option>
                {categories.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center space-x-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full md:w-auto px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-gray-400"
              >
                <option value="name">Sort by Name</option>
                <option value="stock">Sort by Stock</option>
                <option value="price">Sort by Price</option>
                <option value="category">Sort by Category</option>
              </select>
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
              >
                {sortOrder === 'asc' ? '↑' : '↓'}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-100">
            <div className="flex items-center space-x-2">
              <div className="flex border border-gray-300 rounded-lg overflow-hidden">
                <button
                  onClick={() => setViewMode('list')}
                  className={`px-3 py-1.5 text-xs flex items-center ${
                    viewMode === 'list' 
                      ? 'bg-gray-900 text-white' 
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <List className="w-3 h-3 mr-1" />
                  List
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`px-3 py-1.5 text-xs flex items-center ${
                    viewMode === 'grid' 
                      ? 'bg-gray-900 text-white' 
                      : 'bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Grid className="w-3 h-3 mr-1" />
                  Grid
                </button>
              </div>

              {selectedProducts.size > 0 && (
                <div className="flex items-center space-x-2 ml-2">
                  <span className="text-xs text-gray-600">
                    {selectedProducts.size} selected
                  </span>
                  <select
                    value={bulkAction}
                    onChange={(e) => setBulkAction(e.target.value)}
                    className="px-2 py-1.5 border border-gray-300 rounded text-xs"
                  >
                    <option value="">Actions</option>
                    <option value="delete">Delete</option>
                  </select>
                  <button
                    onClick={handleBulkAction}
                    disabled={!bulkAction}
                    className="px-2 py-1.5 bg-red-600 text-white text-xs rounded hover:bg-red-700 disabled:opacity-50"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>

            <div className="text-xs text-gray-500">
              {sortedProducts.length} of {products.length} products
            </div>
          </div>
        </div>
      </div>

      {/* Products List/Grid */}
      {sortedProducts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <div className="max-w-md mx-auto">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Package className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-base font-medium text-gray-900 mb-2">No products</h3>
            <p className="text-sm text-gray-500 mb-6">
              {searchTerm || selectedCategory !== 'all' 
                ? 'Adjust search or filters' 
                : 'Add your first product'
              }
            </p>
            {!searchTerm && selectedCategory === 'all' && (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 bg-gray-900 text-white text-sm rounded-lg hover:bg-black"
              >
                Add Product
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {sortedProducts.map(product => (
            <div key={product.id} className="relative">
              {selectedProducts.size > 0 && (
                <input
                  type="checkbox"
                  checked={selectedProducts.has(product.id)}
                  onChange={() => toggleProductSelection(product.id)}
                  className="absolute top-3 left-3 z-10 w-5 h-5 rounded border-gray-300"
                />
              )}
              <ProductCard
                product={product}
                onEdit={handleEdit}
                onDelete={handleDelete}
                compact={true}
              />
            </div>
          ))}
        </div>
      ) : (
        // Default List View
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-12 gap-4 p-4 border-b border-gray-200 bg-gray-50 text-xs font-medium text-gray-700">
            <div className="col-span-1">
              <input
                type="checkbox"
                checked={selectedProducts.size === sortedProducts.length && sortedProducts.length > 0}
                onChange={selectAllProducts}
                className="w-4 h-4 rounded border-gray-300"
              />
            </div>
            <div className="col-span-4">Product</div>
            <div className="col-span-2 hidden md:block">Category</div>
            <div className="col-span-2 text-center">Stock</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>
          <div className="divide-y divide-gray-100">
            {sortedProducts.map(product => (
              <div key={product.id} className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-gray-50">
                <div className="col-span-1">
                  <input
                    type="checkbox"
                    checked={selectedProducts.has(product.id)}
                    onChange={() => toggleProductSelection(product.id)}
                    className="w-4 h-4 rounded border-gray-300"
                  />
                </div>
                <div className="col-span-4">
                  <div className="font-medium text-gray-900 truncate">{product.name}</div>
                  <div className="text-xs text-gray-500 truncate">{product.code}</div>
                </div>
                <div className="col-span-2 hidden md:block">
                  <span className="bg-gray-100 text-gray-700 px-2 py-1 rounded text-xs">
                    {product.category}
                  </span>
                </div>
                <div className="col-span-2 text-center">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${
                    product.stockQuantity === 0 
                      ? 'bg-red-100 text-red-800'
                      : product.stockQuantity <= product.minStockLevel
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-green-100 text-green-800'
                  }`}>
                    {product.stockQuantity}
                  </span>
                </div>
                <div className="col-span-2 text-right">
                  <span className="font-medium text-gray-900">
                    {formatCurrency(product.sellingPrice)}
                  </span>
                  <div className="text-xs text-gray-500">
                    {product.profitMargin?.toFixed(1)}% margin
                  </div>
                </div>
                <div className="col-span-1 text-right">
                  <div className="flex space-x-1 justify-end">
                    <button
                      onClick={() => handleEdit(product)}
                      className="text-gray-600 hover:text-gray-900 p-1 hover:bg-gray-100 rounded"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(product)}
                      className="text-gray-600 hover:text-red-600 p-1 hover:bg-red-50 rounded"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal - Mobile Optimized */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title={
          <div className="flex items-center justify-between">
            <div className="flex items-center">
              {editingProduct ? (
                <>
                  <Edit2 className="w-5 h-5 mr-2" />
                  <span className="text-lg font-semibold">Edit Product</span>
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 mr-2" />
                  <span className="text-lg font-semibold">New Product</span>
                </>
              )}
            </div>
            <button
              onClick={() => {
                setShowAddModal(false);
                resetForm();
              }}
              className="md:hidden p-2 hover:bg-gray-100 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        }
        size="xl"
        mobileFullscreen={true}
      >
        <form ref={formRef} onSubmit={handleSubmit} className="space-y-6">
          {/* Accordion Sections for better mobile organization */}
          <div className="space-y-4">
            {/* Basic Information Section */}
            <div className="border border-gray-200 rounded-lg">
              <button
                type="button"
                onClick={() => toggleSection('basic')}
                className="w-full p-4 flex items-center justify-between hover:bg-gray-50 rounded-t-lg"
              >
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-blue-50 rounded-lg flex items-center justify-center mr-3">
                    <Hash className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-gray-900">Basic Information</h3>
                    <p className="text-xs text-gray-500 mt-1">Required fields</p>
                  </div>
                </div>
                {expandedSections.basic ? (
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
              </button>
              
              {expandedSections.basic && (
                <div className="p-4 pt-0 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Product Name *
                    </label>
                    <input
                      type="text"
                      value={productForm.name}
                      onChange={(e) => handleInputChange('name', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-400 text-sm"
                      placeholder="Enter product name"
                      required
                    />
                    {formErrors.name && (
                      <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Product Code *
                        <button
                          type="button"
                          onClick={() => handleInputChange('code', generateProductCode())}
                          className="ml-2 text-xs text-blue-600 hover:text-blue-800"
                        >
                          Generate
                        </button>
                      </label>
                      <input
                        type="text"
                        value={productForm.code}
                        onChange={(e) => handleInputChange('code', e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                        placeholder="PROD001"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Category *
                      </label>
                      {!showCategoryInput ? (
                        <select
                          value={productForm.category}
                          onChange={(e) => handleCategoryChange(e.target.value)}
                          className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                          required
                        >
                          <option value="">Select Category</option>
                          {categories.map(category => (
                            <option key={category} value={category}>{category}</option>
                          ))}
                          <option value="new">+ Add New Category</option>
                        </select>
                      ) : (
                        <div className="flex space-x-2">
                          <input
                            type="text"
                            value={newCategoryInput}
                            onChange={(e) => setNewCategoryInput(e.target.value)}
                            className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                            placeholder="Enter new category"
                          />
                          <button
                            type="button"
                            onClick={handleAddNewCategory}
                            className="px-4 py-2.5 bg-gray-900 text-white rounded-lg hover:bg-black text-sm"
                          >
                            Add
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowCategoryInput(false);
                              handleInputChange('category', '');
                            }}
                            className="px-3 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                      {formErrors.category && (
                        <p className="text-red-500 text-xs mt-1">{formErrors.category}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Description
                    </label>
                    <textarea
                      value={productForm.description}
                      onChange={(e) => handleInputChange('description', e.target.value)}
                      rows="2"
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                      placeholder="Product description"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Pricing & Inventory Section */}
            <div className="border border-gray-200 rounded-lg">
              <button
                type="button"
                onClick={() => toggleSection('pricing')}
                className="w-full p-4 flex items-center justify-between hover:bg-gray-50 rounded-t-lg"
              >
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-green-50 rounded-lg flex items-center justify-center mr-3">
                    <DollarSign className="w-4 h-4 text-green-600" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-gray-900">Pricing & Inventory</h3>
                    <p className="text-xs text-gray-500 mt-1">Cost, price, and stock</p>
                  </div>
                </div>
                {expandedSections.pricing ? (
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
              </button>
              
              {expandedSections.pricing && (
                <div className="p-4 pt-0 space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Cost Price *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={productForm.costPrice}
                          onChange={(e) => handleInputChange('costPrice', e.target.value)}
                          className="w-full pl-8 pr-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                          placeholder="0.00"
                          required
                        />
                      </div>
                      {formErrors.costPrice && (
                        <p className="text-red-500 text-xs mt-1">{formErrors.costPrice}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Selling Price *
                      </label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          value={productForm.sellingPrice}
                          onChange={(e) => handleInputChange('sellingPrice', e.target.value)}
                          className="w-full pl-8 pr-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                          placeholder="0.00"
                          required
                        />
                      </div>
                      {formErrors.sellingPrice && (
                        <p className="text-red-500 text-xs mt-1">{formErrors.sellingPrice}</p>
                      )}
                      <div className="mt-2 text-xs text-gray-600">
                        Profit Margin: {calculateProfit()}%
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Stock Quantity *
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={productForm.stockQuantity}
                        onChange={(e) => handleInputChange('stockQuantity', e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                        placeholder="0"
                        required
                      />
                      {formErrors.stockQuantity && (
                        <p className="text-red-500 text-xs mt-1">{formErrors.stockQuantity}</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Low Stock Alert
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={productForm.minStockLevel}
                        onChange={(e) => handleInputChange('minStockLevel', e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                        placeholder="10"
                      />
                      <p className="text-xs text-gray-500 mt-1">
                        Alert when stock reaches this level
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Additional Information Section */}
            <div className="border border-gray-200 rounded-lg">
              <button
                type="button"
                onClick={() => toggleSection('additional')}
                className="w-full p-4 flex items-center justify-between hover:bg-gray-50 rounded-t-lg"
              >
                <div className="flex items-center">
                  <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center mr-3">
                    <Tag className="w-4 h-4 text-purple-600" />
                  </div>
                  <div className="text-left">
                    <h3 className="font-semibold text-gray-900">Additional Information</h3>
                    <p className="text-xs text-gray-500 mt-1">Optional details</p>
                  </div>
                </div>
                {expandedSections.additional ? (
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
              </button>
              
              {expandedSections.additional && (
                <div className="p-4 pt-0 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Supplier
                    </label>
                    <input
                      type="text"
                      value={productForm.supplier}
                      onChange={(e) => handleInputChange('supplier', e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                      placeholder="Supplier name"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Barcode
                      </label>
                      <input
                        type="text"
                        value={productForm.barcode}
                        onChange={(e) => handleInputChange('barcode', e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                        placeholder="Barcode number"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        PLU Code
                      </label>
                      <input
                        type="text"
                        value={productForm.plu}
                        onChange={(e) => handleInputChange('plu', e.target.value)}
                        className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-gray-400 text-sm"
                        placeholder="Price Look-Up code"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Form Actions - Mobile Optimized */}
          <div className="sticky bottom-0 bg-white pt-4 border-t border-gray-200 mt-6">
            <div className="flex flex-col-reverse sm:flex-row sm:justify-end space-y-3 space-y-reverse sm:space-y-0 sm:space-x-3">
              <button
                type="button"
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
                className="px-4 py-3 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-4 py-3 text-sm font-medium text-white bg-gray-900 hover:bg-black rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center"
              >
                {isSaving ? (
                  <>
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                    Saving...
                  </>
                ) : editingProduct ? (
                  <>
                    <Save className="w-4 h-4 mr-2" />
                    Update Product
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4 mr-2" />
                    Add Product
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      {/* Import Modal */}
      <Modal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        title="Import Products"
        size="md"
      >
        <div className="space-y-6">
          <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={importProducts}
              className="hidden"
              id="file-upload"
            />
            <label
              htmlFor="file-upload"
              className="px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-black cursor-pointer inline-block"
            >
              Select JSON File
            </label>
          </div>

          {importProgress > 0 && (
            <div className="space-y-2">
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-gray-900 h-2 rounded-full transition-all"
                  style={{ width: `${importProgress}%` }}
                ></div>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={confirmDelete}
        title="Delete Product"
        message={
          <div className="space-y-3">
            <p>Delete <strong>"{editingProduct?.name}"</strong>?</p>
            <p className="text-sm text-gray-600">
              This action cannot be undone.
            </p>
          </div>
        }
        confirmText={isSaving ? "Deleting..." : "Delete"}
        cancelText="Cancel"
        type="danger"
        isLoading={isSaving}
      />
    </div>
  );
};

export default Products;