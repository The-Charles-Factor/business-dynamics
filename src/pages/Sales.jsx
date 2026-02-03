import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSales } from '../context/SalesContext';
import { useProducts } from '../hooks/useProducts';
import ProductGrid from '../components/sales/ProductGrid';
import Cart from '../components/sales/Cart';
import ScannerSimulator from '../components/sales/ScannerSimulator';
import PaymentModal from '../components/sales/PaymentModal';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import ReceiptTemplate from '../components/common/ReceiptTemplate';
import { simulatePaymentProcessing } from '../utils/simulations';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import { 
  ShoppingCart, 
  CreditCard, 
  Banknote, 
  Trash2, 
  ChevronLeft, 
  Printer,
  Scan,
  Package,
  AlertCircle,
  Calendar,
  History,
  Filter,
  Download,
  Search,
  TrendingUp,
  Receipt,
  Clock,
  CheckCircle,
  XCircle,
  BarChart3,
  RefreshCw,
  User,
  Percent,
  DollarSign,
  Users,
  Phone
} from 'lucide-react';

const Sales = () => {
  const { 
    cart, 
    addToCart, 
    updateCartItem, 
    removeFromCart, 
    clearCart,
    getCartTotals,
    processing 
  } = useSales();

  const { products, loading: productsLoading, refreshProducts } = useProducts();
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [currentSale, setCurrentSale] = useState(null);
  const [saleType, setSaleType] = useState('manual');
  const [scanning, setScanning] = useState(false);
  const [saleStatus, setSaleStatus] = useState('ready');
  const [activeTab, setActiveTab] = useState('products');
  const [viewMode, setViewMode] = useState('pos');
  const [selectedDate, setSelectedDate] = useState('');
  const [salesHistory, setSalesHistory] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPaymentMethod, setFilterPaymentMethod] = useState('all');
  const [stockUpdateStatus, setStockUpdateStatus] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [showCustomerInput, setShowCustomerInput] = useState(false);
  const [discountType, setDiscountType] = useState('amount'); // 'amount' or 'percentage'
  const [discountValue, setDiscountValue] = useState('');
  const [editingPrice, setEditingPrice] = useState(null);
  const receiptRef = useRef(null);
  const quantityInputRef = useRef(null);

  const totals = getCartTotals();

  // Calculate discount amount
  const calculateDiscount = () => {
    if (!discountValue) return 0;
    const value = parseFloat(discountValue) || 0;
    if (discountType === 'amount') {
      return Math.min(value, totals.subtotal);
    } else {
      return Math.min((value / 100) * totals.subtotal, totals.subtotal);
    }
  };

  const discountAmount = calculateDiscount();
  const finalTotal = totals.totalAmount - discountAmount;

  // Load cart from localStorage on component mount
  useEffect(() => {
    const savedCart = localStorage.getItem('pos_current_cart');
    if (savedCart && products.length > 0) {
      try {
        const parsedCart = JSON.parse(savedCart);
        parsedCart.forEach(item => {
          const product = products.find(p => p.id === item.id);
          if (product && product.stockQuantity > 0) {
            addToCart(product, item.quantity);
          }
        });
      } catch (error) {
        console.error('Error loading cart:', error);
        localStorage.removeItem('pos_current_cart');
      }
    }
  }, [products]);

  // Save cart to localStorage
  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem('pos_current_cart', JSON.stringify(cart));
    } else {
      localStorage.removeItem('pos_current_cart');
    }
  }, [cart]);

  // Load sales history
  useEffect(() => {
    loadSalesHistory();
  }, []);

  const loadSalesHistory = () => {
    try {
      const savedSales = JSON.parse(localStorage.getItem('pos_sales') || '[]');
      const sortedSales = savedSales.sort((a, b) => 
        new Date(b.createdAt) - new Date(a.createdAt)
      );
      setSalesHistory(sortedSales);
    } catch (error) {
      console.error('Error loading sales history:', error);
      setSalesHistory([]);
    }
  };

  // Update product stock
  const updateProductStock = useCallback((productId, quantitySold) => {
    try {
      const storedProducts = JSON.parse(localStorage.getItem('pos_products') || '[]');
      const updatedProducts = storedProducts.map(product => {
        if (product.id === productId) {
          const newStock = Math.max(0, (product.stockQuantity || 0) - quantitySold);
          return {
            ...product,
            stockQuantity: newStock,
            updatedAt: new Date().toISOString()
          };
        }
        return product;
      });
      
      localStorage.setItem('pos_products', JSON.stringify(updatedProducts));
      sessionStorage.setItem('pos_products', JSON.stringify(updatedProducts));
      
      if (refreshProducts) {
        refreshProducts();
      }
      
      return true;
    } catch (error) {
      console.error('Error updating stock:', error);
      return false;
    }
  }, [refreshProducts]);

  // Save sale to storage
  const saveSaleToStorage = useCallback((saleData) => {
    setStockUpdateStatus('Updating stock...');
    
    try {
      saleData.items.forEach(item => {
        updateProductStock(item.productId, item.quantity);
      });
      
      setStockUpdateStatus('Saving sale...');

      const existingSales = JSON.parse(localStorage.getItem('pos_sales') || '[]');
      const updatedSales = [saleData, ...existingSales];
      localStorage.setItem('pos_sales', JSON.stringify(updatedSales));
      sessionStorage.setItem('pos_sales', JSON.stringify([saleData, ...existingSales.slice(0, 49)]));
      
      const today = new Date().toDateString();
      const todaySales = existingSales.filter(sale => 
        new Date(sale.createdAt).toDateString() === today
      );
      
      const dashboardData = JSON.parse(localStorage.getItem('pos_dashboard_data') || '{}');
      localStorage.setItem('pos_dashboard_data', JSON.stringify({
        ...dashboardData,
        todaySales: [...todaySales, saleData].reduce((sum, sale) => sum + sale.totalAmount, 0),
        todayProfit: [...todaySales, saleData].reduce((sum, sale) => sum + (sale.totalProfit || 0), 0),
        totalTransactions: existingSales.length + 1
      }));

      const recentActivities = JSON.parse(localStorage.getItem('pos_recent_activities') || '[]');
      const newActivity = {
        id: `activity-${Date.now()}`,
        type: 'sale',
        title: `Sale #${saleData.id.slice(-6)}`,
        amount: saleData.totalAmount,
        items: saleData.items.length,
        profit: saleData.totalProfit || 0,
        timestamp: saleData.createdAt,
        icon: '💰'
      };
      
      localStorage.setItem('pos_recent_activities', 
        JSON.stringify([newActivity, ...recentActivities.slice(0, 9)])
      );

      loadSalesHistory();
      setStockUpdateStatus('');
      return true;
    } catch (error) {
      console.error('Error saving sale:', error);
      setStockUpdateStatus('');
      return false;
    }
  }, [updateProductStock, loadSalesHistory]);

  // Handle quantity change with stock validation
  const handleQuantityChange = (productId, quantity) => {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const maxQuantity = product.stockQuantity;
    const newQuantity = Math.max(1, Math.min(quantity, maxQuantity));
    
    updateCartItem(productId, { quantity: newQuantity });
  };

  // Handle price change for individual items
  const handlePriceUpdate = (productId, newPrice) => {
    const product = cart.find(item => item.id === productId);
    if (!product) return;

    const originalPrice = product.originalPrice || product.price;
    const price = Math.max(0, parseFloat(newPrice) || originalPrice);
    
    updateCartItem(productId, { price, originalPrice });
    setEditingPrice(null);
  };

  // Process payment
  const handleProcessPayment = async (paymentData) => {
    setSaleStatus('processing');
    
    const result = await simulatePaymentProcessing((step) => {
      console.log(step);
    });

    if (result.success) {
      const saleData = {
        id: `SALE-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        items: cart.map(item => ({
          productId: item.id,
          name: item.name,
          code: item.code,
          quantity: item.quantity,
          unitPrice: item.price,
          originalPrice: item.originalPrice || item.price,
          discount: (item.originalPrice || item.price) - item.price,
          totalPrice: item.price * item.quantity,
          costPrice: item.costPrice,
          profit: (item.price - item.costPrice) * item.quantity
        })),
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        discountAmount,
        totalAmount: finalTotal,
        totalProfit: totals.totalProfit - (discountAmount * 0.5), // Adjust profit for discount
        paymentMethod: paymentData.method,
        cashAmount: paymentData.cashAmount || 0,
        changeAmount: paymentData.cashAmount ? paymentData.cashAmount - finalTotal : 0,
        cashierName: 'Demo Cashier',
        customerName: customerName || 'Walk-in Customer',
        customerPhone: customerPhone || '',
        discountType,
        discountValue: discountValue || 0,
        status: 'completed',
        createdAt: new Date().toISOString(),
        transactionId: result.transactionId,
        totals: {
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          discountAmount,
          totalAmount: finalTotal
        }
      };

      const saved = saveSaleToStorage(saleData);
      
      if (saved) {
        setCurrentSale(saleData);
        setShowPaymentModal(false);
        setShowReceipt(true);
        setSaleStatus('completed');
        
        clearCart();
        localStorage.removeItem('pos_current_cart');
        setCustomerName('');
        setCustomerPhone('');
        setDiscountValue('');
      } else {
        alert('Error saving sale. Please try again.');
        setSaleStatus('ready');
      }
    } else {
      setSaleStatus('ready');
      alert('Payment failed. Please try again.');
    }
  };

  // Handle product scan
  const handleScanProduct = async (productCode) => {
    setScanning(true);
    
    await new Promise(resolve => setTimeout(resolve, 300));
    
    const product = products.find(p => 
      p.code?.toString() === productCode.toString() || 
      p.plu?.toString() === productCode.toString() ||
      p.barcode?.toString() === productCode.toString()
    );

    setScanning(false);

    if (product) {
      if (product.stockQuantity > 0) {
        addToCart(product);
        return { success: true, product };
      } else {
        return { success: false, error: 'Out of stock' };
      }
    } else {
      return { success: false, error: 'Product not found' };
    }
  };

  // Quick product add
  const handleQuickProductAdd = (productCode, quantity = 1) => {
    const product = products.find(p => p.code?.toString() === productCode.toString());
    if (product && product.stockQuantity > 0) {
      const maxQuantity = product.stockQuantity;
      const actualQuantity = Math.min(quantity, maxQuantity);
      addToCart(product, actualQuantity);
    }
  };

  // New sale
  const handleNewSale = () => {
    clearCart();
    localStorage.removeItem('pos_current_cart');
    setShowReceipt(false);
    setCurrentSale(null);
    setSaleStatus('ready');
    setActiveTab('products');
    setViewMode('pos');
    setCustomerName('');
    setCustomerPhone('');
    setDiscountValue('');
  };

  // Void item
  const handleVoidItem = (productId) => {
    removeFromCart(productId);
  };

  // Print receipt
  const handlePrintReceipt = () => {
    if (receiptRef.current) {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Receipt - Sale ${currentSale?.id || ''}</title>
          <style>
            body { font-family: 'Courier New', monospace; padding: 20px; }
            .receipt { max-width: 300px; margin: 0 auto; }
          </style>
        </head>
        <body>
          ${receiptRef.current.innerHTML}
        </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    }
  };

  // Filter sales
  const filteredSales = salesHistory.filter(sale => {
    const saleDate = new Date(sale.createdAt).toISOString().split('T')[0];
    const matchesDate = selectedDate ? saleDate === selectedDate : true;
    const matchesSearch = !searchTerm || 
      sale.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sale.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      sale.items.some(item => item.name.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesPaymentMethod = filterPaymentMethod === 'all' || 
      sale.paymentMethod === filterPaymentMethod;
    
    return matchesDate && matchesSearch && matchesPaymentMethod;
  });

  // Calculate metrics
  const salesByDate = salesHistory.reduce((acc, sale) => {
    const date = new Date(sale.createdAt).toDateString();
    if (!acc[date]) {
      acc[date] = {
        date: new Date(sale.createdAt),
        sales: [],
        totalAmount: 0,
        totalProfit: 0,
        transactionCount: 0
      };
    }
    acc[date].sales.push(sale);
    acc[date].totalAmount += sale.totalAmount;
    acc[date].totalProfit += sale.totalProfit || 0;
    acc[date].transactionCount += 1;
    return acc;
  }, {});

  const groupedSales = Object.values(salesByDate).sort((a, b) => b.date - a.date);
  const todaySales = salesHistory.filter(sale => 
    new Date(sale.createdAt).toDateString() === new Date().toDateString()
  );
  const todayTotal = todaySales.reduce((sum, sale) => sum + sale.totalAmount, 0);
  const todayProfit = todaySales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);

  const isMobile = window.innerWidth < 768;

  // Receipt View
  if (showReceipt && currentSale) {
    return (
      <div className="min-h-screen bg-gray-50 p-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <div className="flex items-center justify-between mb-6">
              <button
                onClick={handleNewSale}
                className="flex items-center text-gray-700 hover:text-gray-900"
              >
                <ChevronLeft className="w-5 h-5 mr-2" />
                Back to POS
              </button>
              
              <div className="flex items-center space-x-3">
                <button
                  onClick={handlePrintReceipt}
                  className="flex items-center px-4 py-2 bg-gray-900 text-white rounded-lg hover:bg-black"
                >
                  <Printer className="w-4 h-4 mr-2" />
                  Print
                </button>
              </div>
            </div>

            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-green-500 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8 text-white" />
              </div>
              <p className="text-sm text-gray-600">Transaction ID: {currentSale.id?.slice(0, 16)}</p>
              <p className="text-sm text-gray-600">Customer: {currentSale.customerName}</p>
            </div>
          </div>

          {/* Receipt */}
          <div ref={receiptRef} className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <ReceiptTemplate
              sale={{
                ...currentSale,
                showDiscounts: true
              }}
              storeSettings={{
                name: "POS Store",
                address: "123 Business Street",
                phone: "(555) 123-4567",
                taxRate: 0.16,
                receiptMessage: "Thank you for your business"
              }}
            />
          </div>

          {/* Actions */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <button
              onClick={handleNewSale}
              className="flex items-center justify-center px-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-black"
            >
              <ShoppingCart className="w-5 h-5 mr-2" />
              New Sale
            </button>
            <button
              onClick={() => setViewMode('sales-history')}
              className="flex items-center justify-center px-4 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
            >
              <History className="w-5 h-5 mr-2" />
              History
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sales History View
  if (viewMode === 'sales-history') {
    const filteredTodayTotal = filteredSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const filteredTodayProfit = filteredSales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);
    
    return (
      <div className="min-h-screen bg-gray-50 p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
              <div>
                <div className="flex items-center mb-2">
                  <button
                    onClick={() => setViewMode('pos')}
                    className="flex items-center text-gray-700 hover:text-gray-900 mr-4"
                  >
                    <ChevronLeft className="w-5 h-5 mr-1" />
                    Back to POS
                  </button>
                </div>
              </div>
              
              <div className="flex items-center space-x-3">
                <button
                  onClick={() => {
                    const dataStr = JSON.stringify(filteredSales, null, 2);
                    const dataBlob = new Blob([dataStr], { type: 'application/json' });
                    const url = URL.createObjectURL(dataBlob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `sales-${selectedDate || 'all'}.json`;
                    link.click();
                  }}
                  className="flex items-center px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </button>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Filtered Sales</p>
                    <p className="text-xl font-bold text-gray-900">{formatCurrency(filteredTodayTotal)}</p>
                  </div>
                  <Calendar className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm text-gray-600 mt-1">{filteredSales.length} transactions</p>
              </div>
              
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Filtered Profit</p>
                    <p className="text-xl font-bold text-green-600">{formatCurrency(filteredTodayProfit)}</p>
                  </div>
                  <TrendingUp className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm text-gray-600 mt-1">
                  {filteredTodayTotal > 0 ? `${((filteredTodayProfit / filteredTodayTotal) * 100).toFixed(1)}% margin` : ''}
                </p>
              </div>
              
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Total Sales</p>
                    <p className="text-xl font-bold text-gray-900">
                      {formatCurrency(salesHistory.reduce((sum, sale) => sum + sale.totalAmount, 0))}
                    </p>
                  </div>
                  <Receipt className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-sm text-gray-600 mt-1">{salesHistory.length} total</p>
              </div>
              
              <div className="bg-white rounded-lg border border-gray-200 p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Avg Transaction</p>
                    <p className="text-xl font-bold text-gray-900">
                      {salesHistory.length > 0 
                        ? formatCurrency(salesHistory.reduce((sum, sale) => sum + sale.totalAmount, 0) / salesHistory.length)
                        : formatCurrency(0)
                      }
                    </p>
                  </div>
                  <BarChart3 className="w-6 h-6 text-gray-400" />
                </div>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-lg border border-gray-200 p-4 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Search
                </label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ID, customer, product..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Payment Method
                </label>
                <select
                  value={filterPaymentMethod}
                  onChange={(e) => setFilterPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                >
                  <option value="all">All Methods</option>
                  <option value="cash">Cash</option>
                  <option value="card">Card</option>
                  <option value="mobile">Mobile Money</option>
                </select>
              </div>
              
              <div className="flex items-end">
                <button
                  onClick={() => {
                    setSelectedDate('');
                    setSearchTerm('');
                    setFilterPaymentMethod('all');
                  }}
                  className="w-full px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                >
                  Clear
                </button>
              </div>
            </div>
          </div>

          {/* Sales List */}
          <div className="space-y-6">
            {groupedSales.map((group) => {
              const groupSales = group.sales.filter(sale => {
                const matchesDate = selectedDate ? 
                  new Date(sale.createdAt).toISOString().split('T')[0] === selectedDate : true;
                const matchesSearch = !searchTerm || 
                  sale.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
                  sale.customerName.toLowerCase().includes(searchTerm.toLowerCase());
                const matchesPaymentMethod = filterPaymentMethod === 'all' || 
                  sale.paymentMethod === filterPaymentMethod;
                
                return matchesDate && matchesSearch && matchesPaymentMethod;
              });

              if (groupSales.length === 0) return null;

              const groupTotal = groupSales.reduce((sum, sale) => sum + sale.totalAmount, 0);
              const groupProfit = groupSales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);

              return (
                <div key={group.date.toISOString()} className="bg-white rounded-lg border border-gray-200 overflow-hidden">
                  <div className="bg-gray-50 px-4 py-3 border-b border-gray-200">
                    <div className="flex justify-between items-center">
                      <h3 className="font-medium text-gray-900">
                        {formatDate(group.date)}
                      </h3>
                      <div className="flex items-center space-x-4">
                        <span className="text-sm text-gray-600">
                          {groupSales.length} sales
                        </span>
                        <span className="font-bold text-gray-900">
                          {formatCurrency(groupTotal)}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="divide-y divide-gray-100">
                    {groupSales.map((sale) => (
                      <div key={sale.id} className="p-4 hover:bg-gray-50">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center space-x-3 mb-2">
                              <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                                sale.paymentMethod === 'cash' ? 'bg-green-100 text-green-800' :
                                sale.paymentMethod === 'card' ? 'bg-blue-100 text-blue-800' :
                                'bg-purple-100 text-purple-800'
                              }`}>
                                {sale.paymentMethod?.toUpperCase() || 'CASH'}
                              </span>
                              <span className="text-sm text-gray-500">
                                #{sale.id.slice(0, 12)}
                              </span>
                            </div>
                            <p className="font-medium text-gray-900">{sale.customerName}</p>
                            <p className="text-sm text-gray-500">
                              {sale.items.length} items • {formatDateTime(sale.createdAt)}
                            </p>
                          </div>
                          
                          <div className="text-right">
                            <p className="text-xl font-bold text-gray-900">
                              {formatCurrency(sale.totalAmount)}
                            </p>
                            {sale.discountAmount > 0 && (
                              <p className="text-sm text-red-600">
                                -{formatCurrency(sale.discountAmount)}
                              </p>
                            )}
                            <button
                              onClick={() => {
                                setCurrentSale(sale);
                                setShowReceipt(true);
                              }}
                              className="mt-2 text-sm text-blue-600 hover:text-blue-800 flex items-center justify-end"
                            >
                              <Receipt className="w-4 h-4 mr-1" />
                              View
                            </button>
                          </div>
                        </div>
                        
                        {/* Items with discount info */}
                        <div className="mt-3 space-y-2">
                          {sale.items.map((item, idx) => (
                            <div key={idx} className="flex justify-between items-center text-sm">
                              <div className="flex-1">
                                <span className="text-gray-700">{item.name}</span>
                                {item.discount > 0 && (
                                  <span className="ml-2 text-xs text-red-600">
                                    (Discounted: {formatCurrency(item.unitPrice)})
                                  </span>
                                )}
                              </div>
                              <div className="text-right">
                                <span className="text-gray-900">x{item.quantity}</span>
                                <span className="ml-3 text-gray-900">
                                  {formatCurrency(item.totalPrice)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
            
            {filteredSales.length === 0 && (
              <div className="text-center py-12 bg-white rounded-lg border border-gray-200">
                <History className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">
                  {selectedDate || searchTerm || filterPaymentMethod !== 'all'
                    ? 'No matching sales found'
                    : 'No sales recorded'
                  }
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Loading State
  if (productsLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading products..." />
      </div>
    );
  }

  // Main POS View
  return (
    <div className="min-h-screen bg-gray-50 p-2 md:p-4">
      {/* Mobile Tabs */}
      {isMobile && (
        <div className="sticky top-0 z-10 bg-white border-b border-gray-200 mb-4">
          <div className="flex">
            <button
              onClick={() => setActiveTab('products')}
              className={`flex-1 py-3 text-center text-sm ${
                activeTab === 'products'
                  ? 'text-gray-900 border-b-2 border-gray-900'
                  : 'text-gray-600'
              }`}
            >
              <Package className="w-4 h-4 mx-auto mb-1" />
              Products
            </button>
            <button
              onClick={() => setActiveTab('cart')}
              className={`flex-1 py-3 text-center text-sm relative ${
                activeTab === 'cart'
                  ? 'text-gray-900 border-b-2 border-gray-900'
                  : 'text-gray-600'
              }`}
            >
              <ShoppingCart className="w-4 h-4 mx-auto mb-1" />
              Cart
              {cart.length > 0 && (
                <span className="absolute top-1 right-4 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                  {cart.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setViewMode('sales-history')}
              className={`flex-1 py-3 text-center text-sm ${
                viewMode === 'sales-history'
                  ? 'text-gray-900 border-b-2 border-gray-900'
                  : 'text-gray-600'
              }`}
            >
              <History className="w-4 h-4 mx-auto mb-1" />
              Sales
            </button>
          </div>
        </div>
      )}

      {/* Desktop Header */}
      <div className={`${isMobile && activeTab !== 'products' ? 'hidden' : 'block'}`}>
        {/* Mode Selector */}
        <div className="mb-4">
          <div className="flex items-center space-x-3">
            <div className="bg-white rounded-lg border border-gray-200 p-3">
              <div className="flex space-x-2">
                <button
                  onClick={() => setSaleType('manual')}
                  className={`px-4 py-2 text-sm rounded-lg ${
                    saleType === 'manual' 
                      ? 'bg-gray-900 text-white' 
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  Manual
                </button>
                <button
                  onClick={() => setSaleType('scanning')}
                  className={`px-4 py-2 text-sm rounded-lg flex items-center ${
                    saleType === 'scanning' 
                      ? 'bg-gray-900 text-white' 
                      : 'bg-gray-100 text-gray-700'
                  }`}
                >
                  <Scan className="w-4 h-4 mr-1" />
                  Scan
                </button>
              </div>
            </div>

            {/* Customer Input */}
            <div className="flex-1">
              <div className="flex items-center space-x-2">
                {showCustomerInput ? (
                  <div className="flex-1 flex items-center space-x-2">
                    <input
                      type="text"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Customer name"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <input
                      type="tel"
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="Phone"
                      className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm"
                    />
                    <button
                      onClick={() => setShowCustomerInput(false)}
                      className="px-3 py-2 text-gray-600 hover:text-gray-900"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setShowCustomerInput(true)}
                    className="flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                  >
                    <User className="w-4 h-4 mr-2" />
                    {customerName || 'Add Customer'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Scanner */}
        {saleType === 'scanning' && (
          <div className="mb-4">
            <ScannerSimulator 
              onScan={handleScanProduct}
              products={products}
              scanning={scanning}
              compact={isMobile}
            />
          </div>
        )}

        {/* Quick Actions */}
        <div className="mb-4">
          <div className="bg-white rounded-lg border border-gray-200 p-3">
            <p className="text-sm font-medium text-gray-700 mb-2">Quick Add</p>
            <div className="overflow-x-auto">
              <div className="flex space-x-2 min-w-max">
                {products.slice(0, 8).map(product => (
                  <button
                    key={product.id}
                    onClick={() => handleQuickProductAdd(product.code)}
                    disabled={product.stockQuantity === 0}
                    className={`px-3 py-2 text-sm rounded-lg border flex items-center ${
                      product.stockQuantity > 0
                        ? 'bg-gray-100 border-gray-300 text-gray-700 hover:bg-gray-200'
                        : 'bg-gray-50 border-gray-200 text-gray-400'
                    }`}
                  >
                    <Package className="w-3 h-3 mr-2" />
                    <div className="text-left">
                      <div className="font-medium">{product.code}</div>
                      <div className="text-xs">{product.stockQuantity} in stock</div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Discount Section */}
        {cart.length > 0 && (
          <div className="mb-4">
            <div className="bg-white rounded-lg border border-gray-200 p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="text-sm font-medium text-gray-700">Discount</p>
                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => setDiscountType('amount')}
                    className={`px-3 py-1 text-xs rounded ${discountType === 'amount' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'}`}
                  >
                    Amount
                  </button>
                  <button
                    onClick={() => setDiscountType('percentage')}
                    className={`px-3 py-1 text-xs rounded ${discountType === 'percentage' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-700'}`}
                  >
                    Percentage
                  </button>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="number"
                  value={discountValue}
                  onChange={(e) => setDiscountValue(e.target.value)}
                  placeholder={discountType === 'amount' ? 'Discount amount' : 'Discount %'}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg"
                  min="0"
                  max={discountType === 'amount' ? totals.subtotal : 100}
                />
                <span className="text-sm text-gray-600">
                  -{formatCurrency(discountAmount)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Cart Summary Bar */}
        {cart.length > 0 && (
          <div className="sticky top-16 bg-white rounded-lg border border-gray-200 p-4 mb-4 shadow">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="flex items-center space-x-6">
                <div>
                  <p className="text-xs text-gray-500">Items</p>
                  <p className="text-lg font-bold text-gray-900">{cart.length}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Total</p>
                  <p className="text-xl font-bold text-gray-900">
                    {formatCurrency(finalTotal)}
                  </p>
                </div>
                {discountAmount > 0 && (
                  <div>
                    <p className="text-xs text-gray-500">Discount</p>
                    <p className="text-lg font-bold text-red-600">
                      -{formatCurrency(discountAmount)}
                    </p>
                  </div>
                )}
              </div>
              
              <div className="flex items-center space-x-3">
                <button
                  onClick={clearCart}
                  className="flex items-center px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Clear
                </button>
                <button
                  onClick={() => setShowPaymentModal(true)}
                  disabled={cart.length === 0}
                  className="flex items-center px-6 py-3 text-sm font-medium text-white bg-gray-900 hover:bg-black rounded-lg"
                >
                  <CreditCard className="w-5 h-5 mr-2" />
                  Checkout {formatCurrency(finalTotal)}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Products Grid */}
        <div className={isMobile && activeTab === 'cart' ? 'hidden' : 'block'}>
          <ProductGrid 
            onAddToCart={addToCart}
            showStock={true}
            compact={isMobile}
          />
        </div>
      </div>

      {/* Cart Section */}
      <div className={isMobile && activeTab !== 'cart' ? 'hidden' : 'block'}>
        <div className="bg-white rounded-lg border border-gray-200">
          {/* Cart Header */}
          <div className="p-4 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <h3 className="font-medium text-gray-900">Cart ({cart.length})</h3>
              {cart.length > 0 && (
                <button
                  onClick={clearCart}
                  className="text-sm text-red-600 hover:text-red-800 flex items-center"
                >
                  <Trash2 className="w-4 h-4 mr-1" />
                  Clear All
                </button>
              )}
            </div>
          </div>

          {/* Cart Items */}
          <div className="divide-y divide-gray-100 max-h-[60vh] overflow-y-auto">
            {cart.length === 0 ? (
              <div className="p-8 text-center">
                <ShoppingCart className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500">Cart is empty</p>
              </div>
            ) : (
              cart.map((item) => {
                const product = products.find(p => p.id === item.id);
                const maxStock = product?.stockQuantity || 0;
                const isDiscounted = item.originalPrice && item.price < item.originalPrice;

                return (
                  <div key={item.id} className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">{item.name}</h4>
                        <p className="text-sm text-gray-500">Code: {item.code}</p>
                        {isDiscounted && (
                          <p className="text-xs text-red-600 mt-1">
                            Discounted from {formatCurrency(item.originalPrice)}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => handleVoidItem(item.id)}
                        className="text-gray-400 hover:text-red-600 ml-2"
                      >
                        <XCircle className="w-5 h-5" />
                      </button>
                    </div>

                    {/* Price Editor */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center space-x-2">
                        {editingPrice === item.id ? (
                          <div className="flex items-center space-x-2">
                            <input
                              type="number"
                              defaultValue={item.price}
                              onBlur={(e) => handlePriceUpdate(item.id, e.target.value)}
                              onKeyPress={(e) => e.key === 'Enter' && handlePriceUpdate(item.id, e.target.value)}
                              className="w-24 px-2 py-1 border border-gray-300 rounded text-sm"
                              min="0"
                              step="0.01"
                              autoFocus
                            />
                            <button
                              onClick={() => handlePriceUpdate(item.id, item.price)}
                              className="text-sm text-gray-600 hover:text-gray-900"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center space-x-2">
                            <span className="text-lg font-bold text-gray-900">
                              {formatCurrency(item.price)}
                            </span>
                            {isDiscounted && (
                              <span className="text-sm line-through text-gray-400">
                                {formatCurrency(item.originalPrice)}
                              </span>
                            )}
                            <button
                              onClick={() => setEditingPrice(item.id)}
                              className="text-sm text-blue-600 hover:text-blue-800 flex items-center"
                            >
                              <DollarSign className="w-3 h-3 mr-1" />
                              Edit
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Quantity Selector */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2">
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          className="w-8 h-8 flex items-center justify-center bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          ref={quantityInputRef}
                          value={item.quantity}
                          onChange={(e) => {
                            const value = parseInt(e.target.value) || '';
                            handleQuantityChange(item.id, value);
                          }}
                          onFocus={(e) => e.target.select()}
                          min="1"
                          max={maxStock}
                          className="w-16 px-2 py-1 text-center border border-gray-300 rounded-lg text-sm"
                        />
                        <button
                          onClick={() => handleQuantityChange(item.id, item.quantity + 1)}
                          disabled={item.quantity >= maxStock}
                          className="w-8 h-8 flex items-center justify-center bg-gray-100 rounded-lg hover:bg-gray-200 disabled:opacity-50"
                        >
                          +
                        </button>
                        <span className="text-sm text-gray-600 ml-2">
                          Max: {maxStock}
                        </span>
                      </div>
                      <div className="text-right">
                        <p className="text-lg font-bold text-gray-900">
                          {formatCurrency(item.price * item.quantity)}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Cart Summary */}
          {cart.length > 0 && (
            <div className="p-4 border-t border-gray-200 bg-gray-50">
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-gray-600">Subtotal</span>
                  <span className="font-medium">{formatCurrency(totals.subtotal)}</span>
                </div>
                {discountAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-600">Discount</span>
                    <span className="font-medium text-red-600">-{formatCurrency(discountAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-gray-600">Tax</span>
                  <span className="font-medium">{formatCurrency(totals.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold pt-2 border-t border-gray-200">
                  <span>Total</span>
                  <span>{formatCurrency(finalTotal)}</span>
                </div>
              </div>

              {/* Customer Info */}
              {customerName && (
                <div className="mt-4 p-3 bg-blue-50 rounded-lg">
                  <p className="text-sm font-medium text-blue-900 flex items-center">
                    <User className="w-4 h-4 mr-2" />
                    Customer: {customerName}
                  </p>
                  {customerPhone && (
                    <p className="text-sm text-blue-700 mt-1">
                      <Phone className="w-4 h-4 inline mr-2" />
                      {customerPhone}
                    </p>
                  )}
                </div>
              )}

              {/* Checkout Button */}
              <button
                onClick={() => setShowPaymentModal(true)}
                disabled={cart.length === 0}
                className="w-full mt-4 py-3 bg-gray-900 text-white rounded-lg hover:bg-black font-medium"
              >
                Process Payment {formatCurrency(finalTotal)}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Checkout Button */}
      {isMobile && cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-lg">
          <button
            onClick={() => setShowPaymentModal(true)}
            disabled={cart.length === 0}
            className="w-full py-3 bg-gray-900 text-white rounded-lg font-medium"
          >
            Checkout {formatCurrency(finalTotal)}
          </button>
        </div>
      )}

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onProcessPayment={handleProcessPayment}
        totalAmount={finalTotal}
        discountAmount={discountAmount}
        subtotal={totals.subtotal}
        customerName={customerName || 'Walk-in Customer'}
        processing={saleStatus === 'processing'}
      />

      {/* Processing Overlay */}
      {saleStatus === 'processing' && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-sm mx-4">
            <div className="text-center">
              <LoadingSpinner text="Processing payment..." />
            </div>
          </div>
        </div>
      )}

      {/* Empty State */}
      {cart.length === 0 && !productsLoading && viewMode === 'pos' && (
        <div className="text-center py-12">
          <ShoppingCart className="w-16 h-16 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-600">Add products to cart</p>
        </div>
      )}
    </div>
  );
};

export default Sales;