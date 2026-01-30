import React, { useState, useEffect, useRef } from 'react';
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
  ShoppingBag,
  Filter,
  Trash2,
  Edit2,
  Save,
  RefreshCw,
  Search,
  CheckCircle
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
    minStockLevel: '5',
    supplier: '',
    barcode: '',
    plu: ''
  });
  const [formErrors, setFormErrors] = useState({});
  const [viewMode, setViewMode] = useState('grid');
  const [bulkAction, setBulkAction] = useState('');
  const [selectedProducts, setSelectedProducts] = useState(new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [importProgress, setImportProgress] = useState(0);
  const [showQuickStats, setShowQuickStats] = useState(true);
  const [sortBy, setSortBy] = useState('name'); // 'name', 'stock', 'price', 'category'
  const [sortOrder, setSortOrder] = useState('asc'); // 'asc', 'desc'
  const fileInputRef = useRef(null);

  const categories = getCategories();
  const lowStockProducts = getLowStockProducts();
  const outOfStockProducts = products.filter(p => p.stockQuantity === 0);

  // Calculate inventory metrics
  const inventoryValue = products.reduce((sum, product) => 
    sum + (product.costPrice * product.stockQuantity), 0
  );
  const potentialProfit = products.reduce((sum, product) => 
    sum + ((product.sellingPrice - product.costPrice) * product.stockQuantity), 0
  );
  const avgProfitMargin = products.length > 0 
    ? products.reduce((sum, p) => sum + p.profitMargin, 0) / products.length 
    : 0;

  // Save products to both localStorage and sessionStorage
  const saveProductsToStorage = (productsData) => {
    try {
      // Save to localStorage for persistence
      localStorage.setItem('pos_products', JSON.stringify(productsData));
      // Save to sessionStorage for current session
      sessionStorage.setItem('pos_products', JSON.stringify(productsData));
      console.log('Products saved to storage:', productsData.length);
    } catch (error) {
      console.error('Error saving products to storage:', error);
      showAlert('Error saving products data');
    }
  };

  // Load products from storage on component mount
  useEffect(() => {
    const loadFromStorage = () => {
      try {
        // Try sessionStorage first
        const sessionProducts = sessionStorage.getItem('pos_products');
        if (sessionProducts) {
          console.log('Products loaded from sessionStorage');
        }
        // Fallback to localStorage
        const localProducts = localStorage.getItem('pos_products');
        if (localProducts) {
          console.log('Products loaded from localStorage');
        }
      } catch (error) {
        console.error('Error loading products from storage:', error);
      }
    };
    loadFromStorage();
  }, []);

  // Save products whenever they change
  useEffect(() => {
    if (products.length > 0 && !loading) {
      saveProductsToStorage(products);
    }
  }, [products, loading]);

  // Auto-save form data to sessionStorage
  useEffect(() => {
    if (showAddModal) {
      const formData = { productForm, editingProduct: editingProduct?.id || null };
      sessionStorage.setItem('pos_product_form_draft', JSON.stringify(formData));
    }
  }, [productForm, showAddModal, editingProduct]);

  // Load draft form data
  useEffect(() => {
    const draft = sessionStorage.getItem('pos_product_form_draft');
    if (draft && showAddModal) {
      const parsedDraft = JSON.parse(draft);
      if (!editingProduct) {
        setProductForm(parsedDraft.productForm);
      }
    }
  }, [showAddModal]);

  // Clear draft on successful save
  const clearDraft = () => {
    sessionStorage.removeItem('pos_product_form_draft');
  };

  const showAlert = (message) => {
    setAlertMessage(message);
    setShowSuccessAlert(true);
    setTimeout(() => setShowSuccessAlert(false), 3000);
  };

  const resetForm = () => {
    setProductForm({
      name: '',
      code: '',
      description: '',
      category: '',
      costPrice: '',
      sellingPrice: '',
      stockQuantity: '',
      minStockLevel: '5',
      supplier: '',
      barcode: '',
      plu: ''
    });
    setFormErrors({});
    setEditingProduct(null);
    clearDraft();
  };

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
      minStockLevel: product.minStockLevel || '5',
      supplier: product.supplier || '',
      barcode: product.barcode || '',
      plu: product.plu || ''
    });
    setShowAddModal(true);
  };

  const handleDelete = (product) => {
    setEditingProduct(product);
    setShowDeleteDialog(true);
  };

  const confirmDelete = async () => {
    if (editingProduct) {
      setIsSaving(true);
      try {
        await deleteProduct(editingProduct.id);
        showAlert(`Product "${editingProduct.name}" deleted successfully`);
      } catch (error) {
        showAlert('Error deleting product');
      } finally {
        setIsSaving(false);
        setShowDeleteDialog(false);
        setEditingProduct(null);
      }
    }
  };

  const generateProductCode = () => {
    const prefix = 'PROD';
    const randomNum = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `${prefix}${randomNum}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSaving(true);

    const productData = {
      ...productForm,
      costPrice: parseFloat(productForm.costPrice),
      sellingPrice: parseFloat(productForm.sellingPrice),
      stockQuantity: parseInt(productForm.stockQuantity),
      minStockLevel: parseInt(productForm.minStockLevel),
      profitMargin: ((parseFloat(productForm.sellingPrice) - parseFloat(productForm.costPrice)) / parseFloat(productForm.sellingPrice)) * 100,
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
        showAlert(`Product "${productData.name}" updated successfully`);
      } else {
        await addProduct({
          ...productData,
          id: Date.now().toString() + Math.random().toString(36).substr(2, 9)
        });
        showAlert(`Product "${productData.name}" added successfully`);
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

  const handleBulkAction = async () => {
    if (bulkAction === 'delete' && selectedProducts.size > 0) {
      setIsSaving(true);
      try {
        const promises = Array.from(selectedProducts).map(productId => 
          deleteProduct(productId)
        );
        await Promise.all(promises);
        showAlert(`${selectedProducts.size} products deleted successfully`);
        setSelectedProducts(new Set());
        setBulkAction('');
      } catch (error) {
        showAlert('Error deleting products');
      } finally {
        setIsSaving(false);
      }
    }
  };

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

  const exportProducts = () => {
    try {
      const exportData = products.map(product => ({
        name: product.name,
        code: product.code,
        description: product.description,
        category: product.category,
        costPrice: product.costPrice,
        sellingPrice: product.sellingPrice,
        stockQuantity: product.stockQuantity,
        minStockLevel: product.minStockLevel,
        supplier: product.supplier,
        barcode: product.barcode,
        plu: product.plu
      }));

      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `products-export-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      showAlert('Products exported successfully');
    } catch (error) {
      showAlert('Error exporting products');
    }
  };

  const importProducts = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.json')) {
      showAlert('Please select a JSON file');
      return;
    }

    setIsSaving(true);
    setImportProgress(0);

    try {
      const text = await file.text();
      const importedProducts = JSON.parse(text);
      
      if (!Array.isArray(importedProducts)) {
        throw new Error('Invalid file format');
      }

      let successCount = 0;
      let errorCount = 0;

      for (let i = 0; i < importedProducts.length; i++) {
        const product = importedProducts[i];
        
        try {
          // Validate required fields
          if (!product.name || !product.code || !product.category) {
            errorCount++;
            continue;
          }

          // Check for duplicate code
          const existingProduct = products.find(p => p.code === product.code);
          if (existingProduct) {
            errorCount++;
            continue;
          }

          await addProduct({
            ...product,
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            isActive: true,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
          });

          successCount++;
        } catch (error) {
          errorCount++;
        }

        // Update progress
        setImportProgress(Math.round(((i + 1) / importedProducts.length) * 100));
      }

      setShowImportModal(false);
      showAlert(`Imported ${successCount} products, ${errorCount} failed`);
      
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      showAlert('Error importing products: Invalid file format');
    } finally {
      setIsSaving(false);
      setImportProgress(0);
    }
  };

  const calculateProfit = () => {
    if (productForm.costPrice && productForm.sellingPrice) {
      const cost = parseFloat(productForm.costPrice);
      const selling = parseFloat(productForm.sellingPrice);
      if (selling > 0) {
        return ((selling - cost) / selling * 100).toFixed(1);
      }
    }
    return '0.0';
  };

  const quickAddProduct = (category) => {
    setProductForm(prev => ({
      ...prev,
      category,
      code: generateProductCode()
    }));
    setShowAddModal(true);
  };

  const sortProducts = (productsArray) => {
    return [...productsArray].sort((a, b) => {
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
      
      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });
  };

  const sortedProducts = sortProducts(products);

  if (loading && products.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading products..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4">
      {/* Success Alert */}
      {showSuccessAlert && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center">
            <CheckCircle className="w-5 h-5 mr-2" />
            <span>{alertMessage}</span>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="mb-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 flex items-center">
              <Package className="w-7 h-7 mr-2" />
              Products Management
            </h1>
            <p className="text-gray-600 mt-1">
              Manage your product catalog, inventory, and stock levels
            </p>
          </div>
          <div className="flex flex-wrap gap-2 mt-4 lg:mt-0">
            <button
              onClick={exportProducts}
              className="flex items-center px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              disabled={products.length === 0}
            >
              <Download className="w-4 h-4 mr-2" />
              Export
            </button>
            <button
              onClick={() => setShowImportModal(true)}
              className="flex items-center px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Upload className="w-4 h-4 mr-2" />
              Import
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center px-4 py-2 text-sm bg-gray-900 text-white rounded-lg hover:bg-black transition-colors"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Product
            </button>
          </div>
        </div>

        {/* Quick Stats Toggle */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">Inventory Overview</h2>
          <button
            onClick={() => setShowQuickStats(!showQuickStats)}
            className="text-sm text-blue-600 hover:text-blue-800"
          >
            {showQuickStats ? 'Hide Stats' : 'Show Stats'}
          </button>
        </div>

        {/* Inventory Overview Stats */}
        {showQuickStats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatsCard
              title="Total Products"
              value={products.length}
              subtitle="In catalog"
              color="blue"
              icon={<Package className="w-5 h-5" />}
            />
            <StatsCard
              title="Inventory Value"
              value={formatCurrency(inventoryValue)}
              subtitle="At cost price"
              color="green"
              icon={<DollarSign className="w-5 h-5" />}
            />
            <StatsCard
              title="Avg Profit Margin"
              value={`${avgProfitMargin.toFixed(1)}%`}
              subtitle="Average margin"
              color="purple"
              icon={<BarChart3 className="w-5 h-5" />}
            />
            <StatsCard
              title="Stock Alerts"
              value={lowStockProducts.length + outOfStockProducts.length}
              subtitle="Need attention"
              color="red"
              icon={<AlertTriangle className="w-5 h-5" />}
            />
          </div>
        )}
      </div>

      {/* Stock Alerts Section */}
      {(lowStockProducts.length > 0 || outOfStockProducts.length > 0) && (
        <div className="mb-6">
          <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-lg font-semibold text-yellow-800 flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2" />
                Stock Alerts
              </h3>
              <span className="text-sm text-yellow-700 bg-yellow-100 px-2 py-1 rounded">
                {lowStockProducts.length + outOfStockProducts.length} alerts
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {outOfStockProducts.length > 0 && (
                <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                  <h4 className="font-medium text-red-800 mb-3 flex items-center">
                    <span className="bg-red-100 text-red-800 px-2 py-1 rounded text-xs mr-2">
                      CRITICAL
                    </span>
                    Out of Stock ({outOfStockProducts.length})
                  </h4>
                  <div className="space-y-2">
                    {outOfStockProducts.slice(0, 3).map(product => (
                      <div key={product.id} className="flex justify-between items-center text-sm">
                        <span className="text-red-700 truncate">{product.name}</span>
                        <span className="text-red-600 font-medium bg-red-100 px-2 py-1 rounded">
                          0 in stock
                        </span>
                      </div>
                    ))}
                    {outOfStockProducts.length > 3 && (
                      <p className="text-xs text-red-600 mt-2">
                        +{outOfStockProducts.length - 3} more products out of stock
                      </p>
                    )}
                  </div>
                </div>
              )}
              {lowStockProducts.length > 0 && (
                <div className="bg-orange-50 border border-orange-200 rounded-lg p-4">
                  <h4 className="font-medium text-orange-800 mb-3 flex items-center">
                    <span className="bg-orange-100 text-orange-800 px-2 py-1 rounded text-xs mr-2">
                      WARNING
                    </span>
                    Low Stock ({lowStockProducts.length})
                  </h4>
                  <div className="space-y-2">
                    {lowStockProducts.slice(0, 3).map(product => (
                      <div key={product.id} className="flex justify-between items-center text-sm">
                        <span className="text-orange-700 truncate">{product.name}</span>
                        <span className="text-orange-600 font-medium bg-orange-100 px-2 py-1 rounded">
                          {product.stockQuantity} left (min: {product.minStockLevel})
                        </span>
                      </div>
                    ))}
                    {lowStockProducts.length > 3 && (
                      <p className="text-xs text-orange-600 mt-2">
                        +{lowStockProducts.length - 3} more products with low stock
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Category Actions */}
      <div className="mb-6">
        <h3 className="text-sm font-medium text-gray-700 mb-3">Quick Add by Category</h3>
        <div className="flex flex-wrap gap-2">
          {categories.slice(0, 6).map(category => (
            <button
              key={category}
              onClick={() => quickAddProduct(category)}
              className="px-3 py-2 text-sm bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 border border-blue-200 transition-colors"
            >
              + Add {category}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="flex-1">
              <SearchBar
                onSearch={setSearchTerm}
                placeholder="Search products by name, code, description..."
                value={searchTerm}
                className="w-full"
                icon={<Search className="w-4 h-4" />}
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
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
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 text-sm"
              >
                <option value="name">Sort by Name</option>
                <option value="stock">Sort by Stock</option>
                <option value="price">Sort by Price</option>
                <option value="category">Sort by Category</option>
              </select>
              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                {sortOrder === 'asc' ? '↑' : '↓'}
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <div className="flex border border-gray-300 rounded-lg overflow-hidden">
              <button
                onClick={() => setViewMode('grid')}
                className={`px-3 py-2 text-sm flex items-center ${
                  viewMode === 'grid' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                <Grid className="w-4 h-4 mr-1" />
                Grid
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-2 text-sm flex items-center ${
                  viewMode === 'list' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                <List className="w-4 h-4 mr-1" />
                List
              </button>
            </div>

            {/* Bulk Actions */}
            {selectedProducts.size > 0 && (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">
                  {selectedProducts.size} selected
                </span>
                <select
                  value={bulkAction}
                  onChange={(e) => setBulkAction(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded text-sm"
                >
                  <option value="">Bulk Actions</option>
                  <option value="delete">Delete Selected</option>
                </select>
                <button
                  onClick={handleBulkAction}
                  disabled={!bulkAction}
                  className="px-3 py-2 bg-red-600 text-white text-sm rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Apply
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Products Grid/List */}
      {sortedProducts.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
          <div className="max-w-md mx-auto">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Package className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No products found</h3>
            <p className="text-gray-500 mb-6">
              {searchTerm || selectedCategory !== 'all' 
                ? 'Try adjusting your search or filters' 
                : 'Get started by adding your first product'
              }
            </p>
            {!searchTerm && selectedCategory === 'all' && (
              <div className="space-x-3">
                <button
                  onClick={() => setShowAddModal(true)}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center mx-auto"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Your First Product
                </button>
              </div>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {sortedProducts.map(product => (
            <div key={product.id} className="relative group">
              {selectedProducts.size > 0 && (
                <input
                  type="checkbox"
                  checked={selectedProducts.has(product.id)}
                  onChange={() => toggleProductSelection(product.id)}
                  className="absolute top-3 left-3 z-10 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
              )}
              <ProductCard
                product={product}
                onEdit={handleEdit}
                onDelete={handleDelete}
                showActions={true}
                showStockLevel={true}
                compact={false}
              />
            </div>
          ))}
        </div>
      ) : (
        // List View
        <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-12 gap-4 p-4 border-b border-gray-200 bg-gray-50 font-medium text-gray-700 text-sm">
            <div className="col-span-1">
              <input
                type="checkbox"
                checked={selectedProducts.size === sortedProducts.length && sortedProducts.length > 0}
                onChange={selectAllProducts}
                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
            </div>
            <div className="col-span-3">Product</div>
            <div className="col-span-2">Category</div>
            <div className="col-span-1">Stock</div>
            <div className="col-span-2 text-right">Cost</div>
            <div className="col-span-2 text-right">Price</div>
            <div className="col-span-1 text-right">Actions</div>
          </div>
          <div className="divide-y divide-gray-200 max-h-[600px] overflow-y-auto">
            {sortedProducts.map(product => (
              <div key={product.id} className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-gray-50">
                <div className="col-span-1">
                  <input
                    type="checkbox"
                    checked={selectedProducts.has(product.id)}
                    onChange={() => toggleProductSelection(product.id)}
                    className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                </div>
                <div className="col-span-3">
                  <div className="font-medium text-gray-900 truncate">{product.name}</div>
                  <div className="text-xs text-gray-500 truncate">{product.code}</div>
                </div>
                <div className="col-span-2">
                  <span className="inline-block bg-blue-50 text-blue-700 px-2 py-1 rounded text-xs font-medium">
                    {product.category}
                  </span>
                </div>
                <div className="col-span-1">
                  <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${
                    product.stockQuantity === 0 
                      ? 'bg-red-100 text-red-800'
                      : product.stockQuantity <= product.minStockLevel
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-green-100 text-green-800'
                  }`}>
                    {product.stockQuantity}
                  </span>
                </div>
                <div className="col-span-2 text-right">
                  <span className="font-medium text-gray-700">
                    {formatCurrency(product.costPrice)}
                  </span>
                </div>
                <div className="col-span-2 text-right">
                  <span className="font-medium text-green-600">
                    {formatCurrency(product.sellingPrice)}
                  </span>
                  <div className="text-xs text-gray-500">
                    {product.profitMargin?.toFixed(1)}% margin
                  </div>
                </div>
                <div className="col-span-1 text-right">
                  <div className="flex space-x-2 justify-end">
                    <button
                      onClick={() => handleEdit(product)}
                      className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded"
                      title="Edit"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(product)}
                      className="text-red-600 hover:text-red-800 p-1 hover:bg-red-50 rounded"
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

      {/* Product Count */}
      <div className="mt-6 text-sm text-gray-600">
        Showing {sortedProducts.length} of {products.length} products
      </div>

      {/* Add/Edit Product Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title={
          <div className="flex items-center">
            {editingProduct ? (
              <>
                <Edit2 className="w-5 h-5 mr-2" />
                Edit Product
              </>
            ) : (
              <>
                <Plus className="w-5 h-5 mr-2" />
                Add New Product
              </>
            )}
          </div>
        }
        size="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Basic Information */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-medium text-gray-900 mb-4 pb-2 border-b border-gray-200">
                Basic Information
              </h3>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Product Name *
              </label>
              <input
                type="text"
                value={productForm.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Enter product name"
              />
              {formErrors.name && (
                <p className="text-red-500 text-xs mt-1">{formErrors.name}</p>
              )}
            </div>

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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="e.g., PROD001"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description
              </label>
              <textarea
                value={productForm.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                rows="3"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Product description"
              />
            </div>

            {/* Pricing & Inventory */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-medium text-gray-900 mb-4 pb-2 border-b border-gray-200">
                Pricing & Inventory
              </h3>
            </div>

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
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="0.00"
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
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="0.00"
                />
              </div>
              {formErrors.sellingPrice && (
                <p className="text-red-500 text-xs mt-1">{formErrors.sellingPrice}</p>
              )}
              <div className="mt-2 text-sm text-gray-600">
                Profit Margin: {calculateProfit()}%
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Stock Quantity *
              </label>
              <input
                type="number"
                min="0"
                value={productForm.stockQuantity}
                onChange={(e) => handleInputChange('stockQuantity', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="0"
              />
              {formErrors.stockQuantity && (
                <p className="text-red-500 text-xs mt-1">{formErrors.stockQuantity}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Low Stock Threshold
              </label>
              <input
                type="number"
                min="1"
                value={productForm.minStockLevel}
                onChange={(e) => handleInputChange('minStockLevel', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="5"
              />
            </div>

            {/* Additional Information */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-medium text-gray-900 mb-4 pb-2 border-b border-gray-200">
                Additional Information
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Category *
              </label>
              <select
                value={productForm.category}
                onChange={(e) => handleInputChange('category', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
              >
                <option value="">Select Category</option>
                {categories.map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
                <option value="new">+ Add New Category</option>
              </select>
              {productForm.category === 'new' && (
                <input
                  type="text"
                  placeholder="Enter new category"
                  className="w-full mt-2 px-3 py-2 border border-gray-300 rounded-lg"
                  onChange={(e) => handleInputChange('category', e.target.value)}
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Supplier
              </label>
              <input
                type="text"
                value={productForm.supplier}
                onChange={(e) => handleInputChange('supplier', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Supplier name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Barcode
              </label>
              <input
                type="text"
                value={productForm.barcode}
                onChange={(e) => handleInputChange('barcode', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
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
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Price Look-Up code"
              />
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={() => {
                setShowAddModal(false);
                resetForm();
              }}
              className="px-6 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              disabled={isSaving}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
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
        </form>
      </Modal>

      {/* Import Products Modal */}
      <Modal
        isOpen={showImportModal}
        onClose={() => {
          setShowImportModal(false);
          setImportProgress(0);
        }}
        title={
          <div className="flex items-center">
            <Upload className="w-5 h-5 mr-2" />
            Import Products
          </div>
        }
        size="md"
      >
        <div className="space-y-6">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="text-sm font-medium text-blue-800 mb-2">Import Instructions</h4>
            <ul className="text-sm text-blue-700 space-y-1 list-disc pl-4">
              <li>File must be in JSON format</li>
              <li>Export your products first to see the required format</li>
              <li>Required fields: name, code, category</li>
              <li>Existing product codes will be skipped</li>
            </ul>
          </div>

          <div className="border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
            <Upload className="w-12 h-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-600 mb-4">
              Drag & drop your JSON file here, or click to browse
            </p>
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
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer inline-block"
            >
              Browse Files
            </label>
          </div>

          {importProgress > 0 && (
            <div className="space-y-2">
              <div className="flex justify-between text-sm text-gray-600">
                <span>Importing...</span>
                <span>{importProgress}%</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-green-600 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${importProgress}%` }}
                ></div>
              </div>
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
            <button
              onClick={() => {
                setShowImportModal(false);
                setImportProgress(0);
              }}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              disabled={isSaving}
            >
              Cancel
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => {
          setShowDeleteDialog(false);
          setEditingProduct(null);
        }}
        onConfirm={confirmDelete}
        title={
          <div className="flex items-center text-red-600">
            <AlertTriangle className="w-5 h-5 mr-2" />
            Delete Product
          </div>
        }
        message={
          <div className="space-y-3">
            <p>Are you sure you want to delete <strong>"{editingProduct?.name}"</strong>?</p>
            <p className="text-sm text-gray-600">
              This action cannot be undone. All sales data associated with this product will be affected.
            </p>
            {editingProduct?.stockQuantity > 0 && (
              <div className="bg-yellow-50 border border-yellow-200 rounded p-3">
                <p className="text-sm text-yellow-800 font-medium">
                  ⚠️ This product has {editingProduct.stockQuantity} units in stock.
                  Deleting it will remove this inventory from your system.
                </p>
              </div>
            )}
          </div>
        }
        confirmText={
          isSaving ? "Deleting..." : "Delete Product"
        }
        cancelText="Keep Product"
        type="danger"
        isLoading={isSaving}
      />
    </div>
  );
};

export default Products;