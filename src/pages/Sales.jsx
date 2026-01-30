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
  RefreshCw
} from 'lucide-react';
// statscard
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
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [salesHistory, setSalesHistory] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterPaymentMethod, setFilterPaymentMethod] = useState('all');
  const [stockUpdateStatus, setStockUpdateStatus] = useState('');
  const receiptRef = useRef(null);

  const totals = getCartTotals();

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
        console.error('Error loading cart from localStorage:', error);
        localStorage.removeItem('pos_current_cart');
      }
    }
  }, [products]);

  // Save cart to localStorage whenever cart changes
  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem('pos_current_cart', JSON.stringify(cart));
    } else {
      localStorage.removeItem('pos_current_cart');
    }
  }, [cart]);

  // Load sales history on component mount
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

  // Function to update product stock in localStorage
  const updateProductStock = useCallback((productId, quantitySold) => {
    try {
      // Get current products from localStorage
      const storedProducts = JSON.parse(localStorage.getItem('pos_products') || '[]');
      
      // Find the product and update its stock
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
      
      // Save back to localStorage
      localStorage.setItem('pos_products', JSON.stringify(updatedProducts));
      
      // Update sessionStorage as well
      sessionStorage.setItem('pos_products', JSON.stringify(updatedProducts));
      
      // Refresh products in the hook
      if (refreshProducts) {
        refreshProducts();
      }
      
      return true;
    } catch (error) {
      console.error('Error updating product stock:', error);
      return false;
    }
  }, [refreshProducts]);

  const saveSaleToStorage = useCallback((saleData) => {
    setStockUpdateStatus('Updating stock...');
    
    try {
      // First, update stock for all items in the sale
      saleData.items.forEach(item => {
        const success = updateProductStock(item.productId, item.quantity);
        if (!success) {
          console.warn(`Failed to update stock for product: ${item.name}`);
        }
      });
      
      setStockUpdateStatus('Stock updated. Saving sale...');

      // Save sale to localStorage
      const existingSales = JSON.parse(localStorage.getItem('pos_sales') || '[]');
      const updatedSales = [saleData, ...existingSales];
      localStorage.setItem('pos_sales', JSON.stringify(updatedSales));
      
      // Also save to sessionStorage
      sessionStorage.setItem('pos_sales', JSON.stringify([saleData, ...existingSales.slice(0, 49)]));
      
      // Update dashboard cache
      const today = new Date().toDateString();
      const todaySales = existingSales.filter(sale => 
        new Date(sale.createdAt).toDateString() === today
      );
      
      const dashboardData = JSON.parse(localStorage.getItem('pos_dashboard_data') || '{}');
      const updatedDashboardData = {
        ...dashboardData,
        todaySales: [...todaySales, saleData].reduce((sum, sale) => sum + sale.totalAmount, 0),
        todayProfit: [...todaySales, saleData].reduce((sum, sale) => sum + (sale.totalProfit || 0), 0),
        totalTransactions: existingSales.length + 1,
        bestSellingProduct: dashboardData.bestSellingProduct || { name: 'None', quantity: 0, revenue: 0 }
      };
      
      localStorage.setItem('pos_dashboard_data', JSON.stringify(updatedDashboardData));
      
      // Add to recent activities
      const recentActivities = JSON.parse(localStorage.getItem('pos_recent_activities') || '[]');
      const newActivity = {
        id: `activity-${Date.now()}`,
        type: 'sale',
        title: `Sale #${saleData.id.slice(-6)}`,
        amount: saleData.totalAmount,
        items: saleData.items.length,
        profit: saleData.totalProfit || 0,
        timestamp: saleData.createdAt,
        icon: '💰',
        employee: saleData.BanknoteierName || 'Banknoteier'
      };
      
      localStorage.setItem('pos_recent_activities', 
        JSON.stringify([newActivity, ...recentActivities.slice(0, 9)])
      );

      // Refresh sales history
      loadSalesHistory();
      
      setStockUpdateStatus('');
      return true;
    } catch (error) {
      console.error('Error saving sale:', error);
      setStockUpdateStatus('');
      return false;
    }
  }, [updateProductStock, loadSalesHistory]);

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
          originalPrice: item.originalPrice,
          discount: item.originalPrice - item.price,
          totalPrice: item.price * item.quantity,
          costPrice: item.costPrice,
          profit: (item.price - item.costPrice) * item.quantity
        })),
        subtotal: totals.subtotal,
        taxAmount: totals.taxAmount,
        discountAmount: 0,
        totalAmount: totals.totalAmount,
        totalProfit: totals.totalProfit,
        paymentMethod: paymentData.method,
        BanknoteAmount: paymentData.BanknoteAmount || 0,
        changeAmount: paymentData.BanknoteAmount ? paymentData.BanknoteAmount - totals.totalAmount : 0,
        BanknoteierName: 'Demo Banknoteier',
        customerName: paymentData.customerName || 'Walk-in Customer',
        status: 'completed',
        createdAt: new Date().toISOString(),
        transactionId: result.transactionId,
        totals: {
          subtotal: totals.subtotal,
          taxAmount: totals.taxAmount,
          discountAmount: 0,
          totalAmount: totals.totalAmount
        }
      };

      // Save sale and update stock
      const saved = saveSaleToStorage(saleData);
      
      if (saved) {
        setCurrentSale(saleData);
        setShowPaymentModal(false);
        setShowReceipt(true);
        setSaleStatus('completed');
        
        // Clear cart after successful sale
        clearCart();
        localStorage.removeItem('pos_current_cart');
        
        // Show success message
        setTimeout(() => {
          alert(`Sale completed successfully! Stock updated for ${saleData.items.length} products.`);
        }, 100);
      } else {
        alert('Error saving sale. Please try again.');
        setSaleStatus('ready');
      }
    } else {
      setSaleStatus('ready');
      alert('Payment failed. Please try again.');
    }
  };

  const handlePriceChange = (productId, updates) => {
    updateCartItem(productId, updates);
  };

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
        return { success: true, product, message: `${product.name} added to cart` };
      } else {
        return { success: false, error: 'Product out of stock' };
      }
    } else {
      return { success: false, error: 'Product not found' };
    }
  };

  const handleQuickProductAdd = (productCode, quantity = 1) => {
    const product = products.find(p => p.code?.toString() === productCode.toString());
    if (product) {
      if (product.stockQuantity > 0) {
        addToCart(product, quantity);
      } else {
        alert(`${product.name} is out of stock`);
      }
    }
  };

  const handleNewSale = () => {
    clearCart();
    localStorage.removeItem('pos_current_cart');
    setShowReceipt(false);
    setCurrentSale(null);
    setSaleStatus('ready');
    setActiveTab('products');
    setViewMode('pos');
  };

  const handleVoidItem = (productId) => {
    removeFromCart(productId);
  };

  const handleVoidLastItem = () => {
    if (cart.length > 0) {
      const lastItem = cart[cart.length - 1];
      removeFromCart(lastItem.id);
    }
  };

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
            .header { text-align: center; margin-bottom: 20px; }
            .items { border-top: 1px dashed #000; border-bottom: 1px dashed #000; padding: 10px 0; }
            .item { display: flex; justify-content: space-between; margin: 5px 0; }
            .total { font-weight: bold; margin-top: 10px; }
            .footer { margin-top: 20px; text-align: center; font-size: 12px; }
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

  // Filter sales by selected date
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

  // Group sales by date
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

  // Calculate today's sales summary
  const todaySales = salesHistory.filter(sale => 
    new Date(sale.createdAt).toDateString() === new Date().toDateString()
  );
  const todayTotal = todaySales.reduce((sum, sale) => sum + sale.totalAmount, 0);
  const todayProfit = todaySales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);

  const isMobile = window.innerWidth < 768;

  // Receipt View
  if (showReceipt && currentSale) {
    const saleTotals = currentSale.totals || {};
    const subtotal = Number(saleTotals.subtotal || 0);
    const taxAmount = Number(saleTotals.taxAmount || 0);
    const discountAmount = Number(saleTotals.discountAmount || 0);
    const totalAmount = Number(saleTotals.totalAmount || subtotal + taxAmount - discountAmount);

    return (
      <div className="min-h-screen bg-gradient-to-br from-green-50 to-gray-50 p-4">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <button
              onClick={handleNewSale}
              className="flex items-center text-blue-600 hover:text-blue-800 mb-6"
            >
              <ChevronLeft className="w-5 h-5 mr-2" />
              Back to Point of Sale
            </button>

            <div className="text-center">
              <div className="w-20 h-20 bg-gradient-to-r from-green-400 to-emerald-500 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
                <CheckCircle className="w-10 h-10 text-white" />
              </div>

              <h2 className="text-2xl md:text-3xl font-bold text-green-800 mb-2">
                Sale Completed Successfully!
              </h2>

              <div className="inline-flex items-center bg-green-100 text-green-800 px-4 py-2 rounded-full text-sm font-medium mb-3">
                <Clock className="w-4 h-4 mr-2" />
                {currentSale.createdAt 
                  ? formatDateTime(currentSale.createdAt)
                  : 'Just now'}
              </div>

              {stockUpdateStatus && (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                  <div className="flex items-center justify-center">
                    <RefreshCw className="w-4 h-4 text-blue-600 mr-2 animate-spin" />
                    <span className="text-sm text-blue-700">{stockUpdateStatus}</span>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                <p className="text-gray-600">
                  Transaction ID: <span className="font-mono font-bold">{currentSale.id?.slice(0, 16)}</span>
                </p>
                <p className="text-gray-600">
                  Customer: <span className="font-medium">{currentSale.customerName}</span>
                </p>
                <p className="text-gray-600">
                  Payment: <span className="font-medium capitalize">{currentSale.paymentMethod}</span>
                  {currentSale.BanknoteAmount > 0 && ` • Banknote: ${formatCurrency(currentSale.BanknoteAmount)}`}
                  {currentSale.changeAmount > 0 && ` • Change: ${formatCurrency(currentSale.changeAmount)}`}
                </p>
              </div>
            </div>
          </div>

          {/* Receipt */}
          <div
            ref={receiptRef}
            className="bg-white rounded-2xl border border-gray-200 p-6 md:p-8 mb-8 shadow-xl"
          >
            <ReceiptTemplate
              sale={{
                ...currentSale,
                totals: {
                  subtotal,
                  taxAmount,
                  discountAmount,
                  totalAmount
                }
              }}
              storeSettings={{
                name: "POS Store",
                address: "123 Business Street, City",
                phone: "(555) 123-4567",
                taxRate: 0.16,
                receiptMessage: "Thank you for your business! Please come again."
              }}
            />
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
            <button
              onClick={handlePrintReceipt}
              className="flex items-center justify-center px-6 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-all duration-200 hover:shadow-lg"
            >
              <Printer className="w-5 h-5 mr-3" />
              Print Receipt
            </button>

            <button
              onClick={() => setViewMode('sales-history')}
              className="flex items-center justify-center px-6 py-4 bg-purple-600 text-white rounded-xl hover:bg-purple-700 transition-all duration-200 hover:shadow-lg"
            >
              <History className="w-5 h-5 mr-3" />
              View Sales History
            </button>

            <button
              onClick={handleNewSale}
              className="flex items-center justify-center px-6 py-4 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl hover:from-green-700 hover:to-emerald-700 transition-all duration-200 hover:shadow-lg"
            >
              <ShoppingCart className="w-5 h-5 mr-3" />
              Start New Sale
            </button>
          </div>

          {/* Stock Update Summary */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6 mb-6">
            <h3 className="text-lg font-bold text-blue-800 mb-4 flex items-center">
              <Package className="w-5 h-5 mr-2" />
              Stock Update Summary
            </h3>
            <div className="space-y-3">
              {currentSale.items.map((item, index) => {
                const product = products.find(p => p.id === item.productId);
                const oldStock = product ? product.stockQuantity + item.quantity : 0;
                const newStock = product ? product.stockQuantity : 0;
                
                return (
                  <div key={index} className="flex justify-between items-center p-3 bg-white rounded-lg border border-gray-100">
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{item.name}</p>
                      <p className="text-sm text-gray-500">Code: {item.code}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm text-gray-600">Sold: <span className="font-bold">{item.quantity}</span></p>
                      <p className="text-xs text-gray-500">
                        Stock: {oldStock} → {newStock}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Quick Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-6">
              <h3 className="text-lg font-bold text-blue-800 mb-4 flex items-center">
                <BarChart3 className="w-5 h-5 mr-2" />
                Sale Summary
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Items Sold:</span>
                  <span className="font-bold text-gray-800">{currentSale.items.length}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Quantity:</span>
                  <span className="font-bold text-gray-800">
                    {currentSale.items.reduce((sum, item) => sum + item.quantity, 0)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Profit:</span>
                  <span className="font-bold text-green-600">
                    {formatCurrency(currentSale.totalProfit || 0)}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-xl p-6">
              <h3 className="text-lg font-bold text-green-800 mb-4 flex items-center">
                <TrendingUp className="w-5 h-5 mr-2" />
                Today's Performance
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between">
                  <span className="text-gray-600">Today's Sales:</span>
                  <span className="font-bold text-gray-800">
                    {formatCurrency(todayTotal + totalAmount)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Today's Profit:</span>
                  <span className="font-bold text-green-600">
                    {formatCurrency(todayProfit + (currentSale.totalProfit || 0))}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Transactions:</span>
                  <span className="font-bold text-blue-600">
                    {todaySales.length + 1}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Sales History View
  if (viewMode === 'sales-history') {
    return (
      <div className="min-h-screen bg-gray-50 p-4 md:p-6">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="mb-8">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-6">
              <div>
                <div className="flex items-center mb-2">
                  <button
                    onClick={() => setViewMode('pos')}
                    className="flex items-center text-blue-600 hover:text-blue-800 mr-4"
                  >
                    <ChevronLeft className="w-5 h-5 mr-1" />
                    Back to POS
                  </button>
                  <h1 className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center">
                    <History className="w-7 h-7 mr-3 text-purple-600" />
                    Sales History
                  </h1>
                </div>
                <p className="text-gray-600">Track all sales transactions and performance metrics</p>
              </div>
              
              <div className="flex items-center space-x-3 mt-4 md:mt-0">
                <button
                  onClick={() => {
                    const dataStr = JSON.stringify(filteredSales, null, 2);
                    const dataBlob = new Blob([dataStr], { type: 'application/json' });
                    const url = URL.createObjectURL(dataBlob);
                    const link = document.createElement('a');
                    link.href = url;
                    link.download = `sales-history-${selectedDate || 'all'}.json`;
                    link.click();
                  }}
                  className="flex items-center px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
                >
                  <Download className="w-4 h-4 mr-2" />
                  Export
                </button>
                <button
                  onClick={() => setViewMode('pos')}
                  className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  <ShoppingCart className="w-4 h-4 mr-2" />
                  New Sale
                </button>
              </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Today's Sales</p>
                    <p className="text-2xl font-bold text-gray-900">{formatCurrency(todayTotal)}</p>
                  </div>
                  <Calendar className="w-8 h-8 text-blue-500" />
                </div>
                <p className="text-sm text-gray-600 mt-2">{todaySales.length} transactions</p>
              </div>
              
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Today's Profit</p>
                    <p className="text-2xl font-bold text-green-600">{formatCurrency(todayProfit)}</p>
                  </div>
                  <TrendingUp className="w-8 h-8 text-green-500" />
                </div>
                <p className="text-sm text-gray-600 mt-2">
                  {todayTotal > 0 ? `${((todayProfit / todayTotal) * 100).toFixed(1)}% margin` : 'No sales'}
                </p>
              </div>
              
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Total Sales</p>
                    <p className="text-2xl font-bold text-purple-600">
                      {formatCurrency(salesHistory.reduce((sum, sale) => sum + sale.totalAmount, 0))}
                    </p>
                  </div>
                  <Receipt className="w-8 h-8 text-purple-500" />
                </div>
                <p className="text-sm text-gray-600 mt-2">{salesHistory.length} transactions</p>
              </div>
              
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Avg Transaction</p>
                    <p className="text-2xl font-bold text-orange-600">
                      {salesHistory.length > 0 
                        ? formatCurrency(salesHistory.reduce((sum, sale) => sum + sale.totalAmount, 0) / salesHistory.length)
                        : formatCurrency(0)
                      }
                    </p>
                  </div>
                  <BarChart3 className="w-8 h-8 text-orange-500" />
                </div>
                <p className="text-sm text-gray-600 mt-2">Per sale average</p>
              </div>
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Calendar className="w-4 h-4 inline mr-1" />
                  Select Date
                </label>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Search className="w-4 h-4 inline mr-1" />
                  Search
                </label>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search by ID, customer, or product..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <Filter className="w-4 h-4 inline mr-1" />
                  Payment Method
                </label>
                <select
                  value={filterPaymentMethod}
                  onChange={(e) => setFilterPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">All Methods</option>
                  <option value="Banknote">Banknote</option>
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
                  Clear Filters
                </button>
              </div>
            </div>
          </div>

          {/* Sales List */}
          <div className="space-y-6">
            {/* Date Grouped View */}
            {groupedSales.map((group) => (
              <div key={group.date.toISOString()} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-6 py-4 border-b border-gray-200">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold text-gray-800">
                      {formatDate(group.date)}
                    </h3>
                    <div className="flex items-center space-x-4">
                      <span className="text-sm text-gray-600">
                        {group.transactionCount} sales
                      </span>
                      <span className="font-bold text-green-600">
                        {formatCurrency(group.totalAmount)}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="divide-y divide-gray-100">
                  {group.sales.map((sale) => (
                    <div key={sale.id} className="px-6 py-4 hover:bg-gray-50 transition-colors">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3">
                            <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                              sale.paymentMethod === 'Banknote' ? 'bg-green-100 text-green-800' :
                              sale.paymentMethod === 'card' ? 'bg-blue-100 text-blue-800' :
                              'bg-purple-100 text-purple-800'
                            }`}>
                              {sale.paymentMethod?.toUpperCase() || 'Banknote'}
                            </span>
                            <span className="font-mono text-sm text-gray-500">
                              #{sale.id.slice(0, 12)}
                            </span>
                          </div>
                          <p className="font-medium text-gray-900 mt-2">{sale.customerName}</p>
                          <p className="text-sm text-gray-500 mt-1">
                            {sale.items.length} items • {formatDateTime(sale.createdAt)}
                          </p>
                        </div>
                        
                        <div className="text-right">
                          <p className="text-2xl font-bold text-gray-900">
                            {formatCurrency(sale.totalAmount)}
                          </p>
                          <p className="text-sm text-green-600">
                            Profit: {formatCurrency(sale.totalProfit || 0)}
                          </p>
                          <button
                            onClick={() => {
                              setCurrentSale(sale);
                              setShowReceipt(true);
                            }}
                            className="mt-2 text-sm text-blue-600 hover:text-blue-800 flex items-center justify-end"
                          >
                            <Receipt className="w-4 h-4 mr-1" />
                            View Receipt
                          </button>
                        </div>
                      </div>
                      
                      {/* Products List */}
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {sale.items.slice(0, 2).map((item, idx) => (
                          <div key={idx} className="bg-gray-50 rounded-lg p-3">
                            <div className="flex justify-between">
                              <span className="text-sm font-medium text-gray-700">{item.name}</span>
                              <span className="text-sm text-gray-600">x{item.quantity}</span>
                            </div>
                            <div className="flex justify-between text-xs text-gray-500">
                              <span>Code: {item.code}</span>
                              <span>{formatCurrency(item.totalPrice)}</span>
                            </div>
                          </div>
                        ))}
                        {sale.items.length > 2 && (
                          <div className="bg-gray-50 rounded-lg p-3 flex items-center justify-center">
                            <span className="text-sm text-gray-500">
                              +{sale.items.length - 2} more items
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
            
            {filteredSales.length === 0 && (
              <div className="text-center py-16 bg-white rounded-xl border border-gray-200">
                <History className="w-16 h-16 text-gray-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No sales found</h3>
                <p className="text-gray-500 mb-6">
                  {selectedDate || searchTerm || filterPaymentMethod !== 'all'
                    ? 'Try adjusting your filters'
                    : 'No sales recorded yet. Make your first sale!'
                  }
                </p>
                <button
                  onClick={() => setViewMode('pos')}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center mx-auto"
                >
                  <ShoppingCart className="w-5 h-5 mr-2" />
                  Start First Sale
                </button>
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
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 p-2 md:p-4">
      {/* Mobile Tab Navigation */}
      {isMobile && (
        <div className="sticky top-0 z-10 bg-white border-b border-gray-200 mb-4">
          <div className="flex">
            <button
              onClick={() => setActiveTab('products')}
              className={`flex-1 py-3 text-center font-medium text-sm ${
                activeTab === 'products'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
              }`}
            >
              <Package className="w-4 h-4 mx-auto mb-1" />
              Products
            </button>
            <button
              onClick={() => setActiveTab('cart')}
              className={`flex-1 py-3 text-center font-medium text-sm relative ${
                activeTab === 'cart'
                  ? 'text-blue-600 border-b-2 border-blue-600'
                  : 'text-gray-600 hover:text-gray-900'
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
              className={`flex-1 py-3 text-center font-medium text-sm ${
                viewMode === 'sales-history'
                  ? 'text-purple-600 border-b-2 border-purple-600'
                  : 'text-gray-600 hover:text-gray-900'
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
        <div className="mb-4 md:mb-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between">
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-gray-900">Point of Sale</h1>
              <p className="text-gray-600 text-sm md:text-base">Process customer transactions</p>
            </div>
            
            <div className="flex items-center space-x-3 mt-3 md:mt-0">
              <div className="bg-white px-4 py-2 rounded-lg border border-gray-200 shadow-sm">
                <div className="flex items-center">
                  <Calendar className="w-4 h-4 text-gray-500 mr-2" />
                  <span className="text-sm font-medium text-gray-700">
                    {formatDate(new Date())}
                  </span>
                </div>
              </div>
              
              <button
                onClick={() => setViewMode('sales-history')}
                className="flex items-center px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700"
              >
                <History className="w-4 h-4 mr-2" />
                Sales History
              </button>
            </div>
          </div>
        </div>

        {/* Mode Selector & Scanner Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
            <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center">
              <Scan className="w-4 h-4 mr-2" />
              Sale Mode
            </h3>
            <div className="flex space-x-2">
              <button
                onClick={() => setSaleType('manual')}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg transition-colors flex items-center justify-center ${
                  saleType === 'manual' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Manual Entry
              </button>
              <button
                onClick={() => setSaleType('scanning')}
                className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg transition-colors flex items-center justify-center ${
                  saleType === 'scanning' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                <Scan className="w-4 h-4 mr-1" />
                Scanner Mode
              </button>
            </div>
          </div>

          {saleType === 'scanning' && (
            <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-sm">
              <ScannerSimulator 
                onScan={handleScanProduct}
                products={products}
                scanning={scanning}
                compact={isMobile}
              />
            </div>
          )}
        </div>

        {/* Quick Actions & Totals Bar */}
        {cart.length > 0 && (
          <div className="sticky top-16 md:top-auto md:relative bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-lg z-10">
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
              <div className="grid grid-cols-2 gap-3 md:flex md:items-center md:space-x-6">
                <div className="text-center md:text-left">
                  <p className="text-xs text-gray-500">Items</p>
                  <p className="text-xl font-bold text-gray-900">{cart.length}</p>
                </div>
                <div className="text-center md:text-left">
                  <p className="text-xs text-gray-500">Total</p>
                  <p className="text-xl font-bold text-green-600">
                    {formatCurrency(totals.totalAmount)}
                  </p>
                </div>
                <div className="col-span-2 md:col-span-1 text-center md:text-left">
                  <p className="text-xs text-gray-500">Profit</p>
                  <p className="text-lg font-bold text-blue-600">
                    {formatCurrency(totals.totalProfit)}
                  </p>
                </div>
              </div>
              
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="flex space-x-2">
                  <button
                    onClick={handleVoidLastItem}
                    disabled={cart.length === 0}
                    className="flex items-center px-4 py-2 text-sm bg-amber-500 text-white rounded-lg hover:bg-amber-600 disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Void Last
                  </button>
                  <button
                    onClick={clearCart}
                    className="flex items-center px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    <XCircle className="w-4 h-4 mr-2" />
                    Clear All
                  </button>
                </div>
                <button
                  onClick={() => setShowPaymentModal(true)}
                  disabled={cart.length === 0 || saleStatus === 'processing'}
                  className="flex items-center px-6 py-3 text-sm font-medium text-white bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 rounded-lg disabled:opacity-50 shadow-md hover:shadow-lg transition-all"
                >
                  <CreditCard className="w-5 h-5 mr-3" />
                  {saleStatus === 'processing' ? 'Processing...' : `Checkout ${formatCurrency(totals.totalAmount)}`}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Product Codes */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4 shadow-sm">
          <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center">
            <Package className="w-4 h-4 mr-2" />
            Quick Add Products
          </h3>
          <div className="overflow-x-auto">
            <div className="flex space-x-2 min-w-max pb-2">
              {products.slice(0, 10).map(product => (
                <button
                  key={product.id}
                  onClick={() => handleQuickProductAdd(product.code)}
                  disabled={product.stockQuantity === 0}
                  className={`px-4 py-2 text-sm rounded-xl border transition-all flex items-center whitespace-nowrap ${
                    product.stockQuantity > 0
                      ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 hover:shadow'
                      : 'bg-gray-100 border-gray-200 text-gray-400 cursor-not-allowed'
                  }`}
                >
                  <Package className="w-4 h-4 mr-2" />
                  <div className="text-left">
                    <div className="font-medium">{product.code}</div>
                    <div className="text-xs">{product.name.substring(0, isMobile ? 8 : 15)}</div>
                  </div>
                  {product.stockQuantity === 0 && (
                    <span className="ml-2 text-xs bg-red-100 text-red-800 px-1 py-0.5 rounded">Out</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Products Grid */}
        <div className={isMobile && activeTab === 'cart' ? 'hidden' : 'block'}>
          <ProductGrid 
            onAddToCart={addToCart}
            showStock={true}
            compact={isMobile}
          />
        </div>
      </div>

      {/* Cart Section - Mobile Tab */}
      <div className={isMobile && activeTab !== 'cart' ? 'hidden' : 'block'}>
        <Cart
          cart={cart}
          onUpdateQuantity={updateCartItem}
          onRemoveItem={handleVoidItem}
          onPriceChange={handlePriceChange}
          totals={totals}
          compact={isMobile}
        />
      </div>

      {/* Fixed Mobile Checkout Button */}
      {isMobile && cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4 shadow-2xl">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Total</p>
              <p className="text-xl font-bold text-green-600">
                {formatCurrency(totals.totalAmount)}
              </p>
            </div>
            <button
              onClick={() => setShowPaymentModal(true)}
              disabled={saleStatus === 'processing'}
              className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-lg font-medium hover:from-green-700 hover:to-emerald-700 disabled:opacity-50 shadow-lg hover:shadow-xl transition-all flex items-center"
            >
              <CreditCard className="w-5 h-5 mr-2" />
              Checkout
            </button>
          </div>
        </div>
      )}

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onProcessPayment={handleProcessPayment}
        totalAmount={totals.totalAmount}
        processing={saleStatus === 'processing'}
      />

      {/* Processing Overlay */}
      {saleStatus === 'processing' && (
        <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-8 max-w-sm mx-4 shadow-2xl">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CreditCard className="w-8 h-8 text-blue-600 animate-pulse" />
              </div>
              <LoadingSpinner text="Processing payment..." />
              <p className="text-sm text-gray-600 mt-4">
                Please wait while we process your transaction
              </p>
              {stockUpdateStatus && (
                <p className="text-sm text-blue-600 mt-2 flex items-center justify-center">
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  {stockUpdateStatus}
                </p>
              )}
              <div className="mt-6 text-xs text-gray-500 flex items-center justify-center">
                <AlertCircle className="w-4 h-4 mr-2" />
                Do not close this window
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Empty Cart State */}
      {cart.length === 0 && !productsLoading && viewMode === 'pos' && (
        <div className="text-center py-16 bg-white rounded-2xl border border-gray-200 shadow-sm">
          <div className="max-w-md mx-auto">
            <ShoppingCart className="w-20 h-20 text-gray-300 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-gray-900 mb-2">Ready to Make a Sale?</h3>
            <p className="text-gray-600 mb-8">Add products to cart to start a new transaction</p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={() => setSaleType('scanning')}
                className="flex items-center justify-center px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 shadow-md hover:shadow-lg"
              >
                <Scan className="w-5 h-5 mr-3" />
                Start Scanning
              </button>
              <button
                onClick={() => document.querySelector('input[type="search"]')?.focus()}
                className="flex items-center justify-center px-6 py-3 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200"
              >
                <Search className="w-5 h-5 mr-3" />
                Search Products
              </button>
            </div>
            <div className="mt-8 pt-8 border-t border-gray-100">
              <p className="text-sm text-gray-500 mb-3">Quick Stats</p>
              <div className="grid grid-cols-3 gap-4">
                <div className="text-center">
                  <p className="text-2xl font-bold text-blue-600">{todaySales.length}</p>
                  <p className="text-xs text-gray-500">Today's Sales</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{formatCurrency(todayTotal)}</p>
                  <p className="text-xs text-gray-500">Today's Revenue</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold text-purple-600">{salesHistory.length}</p>
                  <p className="text-xs text-gray-500">Total Sales</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;