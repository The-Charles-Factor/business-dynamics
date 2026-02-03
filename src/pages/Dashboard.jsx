import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSales } from '../context/SalesContext';
import { useProducts } from '../hooks/useProducts';
import StatsCard from '../components/ui/StatsCard';
import { formatCurrency, formatDate, formatTime, formatDateTime } from '../utils/formatters';
import { 
  TrendingUp, 
  TrendingDown,
  Package,
  ShoppingCart,
  BarChart3,
  DollarSign,
  Users,
  Calendar,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
  Clock,
  ArrowRight,
  ChevronRight,
  Activity,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon,
  Receipt,
  Filter,
  Download,
  Search,
  MoreVertical,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const Dashboard = () => {
  const { user } = useAuth();
  const { cart, dailyTarget } = useSales();
  const { products, loading: productsLoading, getLowStockProducts, refreshProducts } = useProducts();
  
  // State
  const [dashboardData, setDashboardData] = useState({
    todaySales: 0,
    todayProfit: 0,
    totalTransactions: 0,
    lowStockItems: 0,
    averageTransaction: 0,
    profitMargin: 0,
    targetAchievement: 0,
    totalProducts: 0,
    inventoryValue: 0,
    potentialRevenue: 0
  });

  const [recentActivities, setRecentActivities] = useState([]);
  const [salesHistory, setSalesHistory] = useState([]);
  const [salesTrend, setSalesTrend] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [showSensitiveData, setShowSensitiveData] = useState(false);
  const [timeRange, setTimeRange] = useState('week');
  const [bestSellingProduct, setBestSellingProduct] = useState({
    name: 'None',
    quantity: 0,
    revenue: 0
  });

  // Sales History Filters
  const [historySearch, setHistorySearch] = useState('');
  const [historyDateFilter, setHistoryDateFilter] = useState('');
  const [historyPaymentFilter, setHistoryPaymentFilter] = useState('all');
  const [showAllHistory, setShowAllHistory] = useState(false);
  const [sortHistoryBy, setSortHistoryBy] = useState('date'); // 'date', 'amount', 'profit'
  const [sortHistoryOrder, setSortHistoryOrder] = useState('desc'); // 'asc', 'desc'

  // Calculate metrics from localStorage data
  const calculateMetrics = useCallback(() => {
    try {
      // Load sales data
      const salesData = JSON.parse(localStorage.getItem('pos_sales') || '[]');
      const productsData = JSON.parse(localStorage.getItem('pos_products') || '[]');
      const activitiesData = JSON.parse(localStorage.getItem('pos_recent_activities') || '[]');
      
      const today = new Date().toDateString();
      
      // Filter today's sales
      const todaySales = salesData.filter(sale => {
        if (!sale.createdAt) return false;
        return new Date(sale.createdAt).toDateString() === today;
      });

      // Calculate today's metrics
      const todaySalesAmount = todaySales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
      const todayProfitAmount = todaySales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);
      const totalTransactions = salesData.length;
      const avgTransaction = todaySales.length > 0 ? todaySalesAmount / todaySales.length : 0;
      const profitMargin = todaySalesAmount > 0 ? (todayProfitAmount / todaySalesAmount) * 100 : 0;
      
      // Calculate inventory metrics
      const inventoryValue = productsData.reduce((sum, product) => 
        sum + (product.costPrice * product.stockQuantity), 0
      );
      
      const potentialRevenue = productsData.reduce((sum, product) => 
        sum + (product.sellingPrice * product.stockQuantity), 0
      );

      // Find best selling product
      const productSalesMap = {};
      salesData.forEach(sale => {
        sale.items?.forEach(item => {
          if (!productSalesMap[item.productId]) {
            productSalesMap[item.productId] = {
              name: item.name,
              quantity: 0,
              revenue: 0
            };
          }
          productSalesMap[item.productId].quantity += item.quantity || 0;
          productSalesMap[item.productId].revenue += item.totalPrice || 0;
        });
      });

      const bestSeller = Object.values(productSalesMap).length > 0
        ? Object.values(productSalesMap).reduce((a, b) => 
            a.quantity > b.quantity ? a : b
          )
        : { name: 'None', quantity: 0, revenue: 0 };

      // Calculate low stock items
      const lowStockItems = productsData.filter(product => 
        product.stockQuantity > 0 && product.stockQuantity <= (product.minStockLevel || 5)
      ).length;

      // Target achievement
      const targetAchievement = dailyTarget > 0 ? (todaySalesAmount / dailyTarget) * 100 : 0;

      // Update dashboard data
      setDashboardData({
        todaySales: todaySalesAmount,
        todayProfit: todayProfitAmount,
        totalTransactions,
        lowStockItems,
        averageTransaction: avgTransaction,
        profitMargin,
        targetAchievement,
        totalProducts: productsData.length,
        inventoryValue,
        potentialRevenue
      });

      // Set best selling product
      setBestSellingProduct(bestSeller);

      // Set recent activities
      if (activitiesData.length > 0) {
        setRecentActivities(activitiesData.slice(0, 5));
      } else if (todaySales.length > 0) {
        // Generate activities from today's sales
        const recentActivities = todaySales.slice(0, 3).map(sale => ({
          id: `activity-${sale.id}`,
          type: 'sale',
          title: `Sale #${sale.id?.slice(-6)}`,
          amount: sale.totalAmount,
          items: sale.items?.length || 0,
          profit: sale.totalProfit || 0,
          timestamp: sale.createdAt || new Date().toISOString(),
          icon: '💰'
        }));
        setRecentActivities(recentActivities);
      }

      // Set sales history
      const sortedSales = [...salesData].sort((a, b) => 
        new Date(b.createdAt) - new Date(a.createdAt)
      );
      setSalesHistory(sortedSales);

      // Generate sales trend
      generateSalesTrend(salesData, timeRange);

    } catch (error) {
      console.error('Error calculating metrics:', error);
    }
  }, [dailyTarget, timeRange]);

  // Load data on component mount and when dependencies change
  useEffect(() => {
    const loadData = async () => {
      setLoading(true);
      try {
        calculateMetrics();
      } catch (error) {
        console.error('Error loading dashboard data:', error);
      } finally {
        setLoading(false);
      }
    };

    loadData();
    
    // Refresh data every 2 minutes
    const interval = setInterval(() => {
      refreshDashboard();
    }, 120000);

    return () => clearInterval(interval);
  }, [calculateMetrics]);

  // Listen for storage changes
  useEffect(() => {
    const handleStorageChange = () => {
      calculateMetrics();
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [calculateMetrics]);

  // Generate sales trend data
  const generateSalesTrend = useCallback((salesData, range) => {
    let days = 7; // Default week
    if (range === 'day') days = 1;
    if (range === 'month') days = 30;
    
    const trendData = Array.from({ length: days }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (days - 1 - i));
      const dateStr = date.toDateString();
      
      const daySales = salesData.filter(sale => {
        if (!sale.createdAt) return false;
        return new Date(sale.createdAt).toDateString() === dateStr;
      });
      
      const dayTotal = daySales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
      const dayProfit = daySales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);
      const transactionCount = daySales.length;
      
      return {
        date: dateStr,
        day: date.toLocaleDateString('en-US', { weekday: 'short' }),
        sales: dayTotal,
        profit: dayProfit,
        transactions: transactionCount,
        profitMargin: dayTotal > 0 ? (dayProfit / dayTotal) * 100 : 0
      };
    });

    setSalesTrend(trendData);
  }, []);

  // Filter and sort sales history
  const filteredSalesHistory = useMemo(() => {
    return salesHistory.filter(sale => {
      const matchesSearch = !historySearch || 
        sale.id.toLowerCase().includes(historySearch.toLowerCase()) ||
        sale.customerName?.toLowerCase().includes(historySearch.toLowerCase()) ||
        sale.items?.some(item => item.name.toLowerCase().includes(historySearch.toLowerCase()));
      
      const matchesDate = !historyDateFilter || 
        new Date(sale.createdAt).toISOString().split('T')[0] === historyDateFilter;
      
      const matchesPayment = historyPaymentFilter === 'all' || 
        sale.paymentMethod === historyPaymentFilter;
      
      return matchesSearch && matchesDate && matchesPayment;
    }).sort((a, b) => {
      let aVal, bVal;
      
      switch (sortHistoryBy) {
        case 'date':
          aVal = new Date(a.createdAt);
          bVal = new Date(b.createdAt);
          break;
        case 'amount':
          aVal = a.totalAmount;
          bVal = b.totalAmount;
          break;
        case 'profit':
          aVal = a.totalProfit || 0;
          bVal = b.totalProfit || 0;
          break;
        default:
          return 0;
      }
      
      return sortHistoryOrder === 'desc' ? bVal - aVal : aVal - bVal;
    });
  }, [salesHistory, historySearch, historyDateFilter, historyPaymentFilter, sortHistoryBy, sortHistoryOrder]);

  // Get history summary
  const historySummary = useMemo(() => {
    const filtered = filteredSalesHistory;
    const totalAmount = filtered.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const totalProfit = filtered.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);
    const totalItems = filtered.reduce((sum, sale) => sum + (sale.items?.length || 0), 0);
    
    return {
      count: filtered.length,
      totalAmount,
      totalProfit,
      totalItems,
      averageAmount: filtered.length > 0 ? totalAmount / filtered.length : 0
    };
  }, [filteredSalesHistory]);

  // Export sales history
  const exportSalesHistory = () => {
    try {
      const exportData = {
        summary: historySummary,
        sales: filteredSalesHistory,
        exportedAt: new Date().toISOString()
      };
      
      const dataStr = JSON.stringify(exportData, null, 2);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sales-history-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error exporting sales history:', error);
    }
  };

  // Refresh dashboard data
  const refreshDashboard = useCallback(() => {
    setLoading(true);
    setTimeout(() => {
      calculateMetrics();
      if (refreshProducts) {
        refreshProducts();
      }
      setLastRefresh(new Date());
      setLoading(false);
    }, 300);
  }, [calculateMetrics, refreshProducts]);

  // Get greeting based on time
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  // Blurred value component for sensitive data
  const SensitiveValue = ({ value, isCurrency = true, className = '' }) => {
    if (showSensitiveData) {
      return (
        <span className={`font-bold ${className}`}>
          {isCurrency ? formatCurrency(value) : value}
        </span>
      );
    }
    
    return (
      <div className="relative">
        <span className="blur-sm font-bold">
          {isCurrency ? formatCurrency(value) : value}
        </span>
        <button
          onClick={() => setShowSensitiveData(true)}
          className="absolute inset-0 flex items-center justify-center text-xs text-blue-600 hover:text-blue-800"
        >
          <Eye className="w-4 h-4" />
        </button>
      </div>
    );
  };

  // Sales Trend Chart Component
  const SalesTrendChart = () => {
    if (salesTrend.length === 0) {
      return (
        <div className="text-center py-8">
          <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
          <p className="text-gray-500">No sales data available</p>
        </div>
      );
    }

    const maxSales = Math.max(...salesTrend.map(d => d.sales), 1);
    const maxProfit = Math.max(...salesTrend.map(d => d.profit), 1);
    const totalSales = salesTrend.reduce((sum, d) => sum + d.sales, 0);

    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex space-x-2">
            {['day', 'week', 'month'].map(range => (
              <button
                key={range}
                onClick={() => setTimeRange(range)}
                className={`px-3 py-1 text-xs rounded-lg ${
                  timeRange === range
                    ? 'bg-gray-900 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
          <div className="text-sm text-gray-600">
            Total: <SensitiveValue value={totalSales} />
          </div>
        </div>

        {/* Sales Bars */}
        <div className="space-y-3">
          <div className="text-sm font-medium text-gray-700">Sales Performance</div>
          <div className="flex items-end space-x-1 h-32">
            {salesTrend.map((day, idx) => (
              <div key={idx} className="flex-1 flex flex-col items-center">
                <div className="text-xs text-gray-500 mb-1 truncate w-full text-center">
                  {day.day}
                </div>
                <div className="relative w-full flex justify-center">
                  <div
                    className="w-3/4 bg-gradient-to-t from-gray-900 to-gray-700 rounded-t-lg transition-all duration-300 hover:opacity-90 cursor-pointer"
                    style={{ height: `${(day.sales / maxSales) * 100}px` }}
                    title={`${day.day}: ${formatCurrency(day.sales)}`}
                  />
                  {day.profit > 0 && (
                    <div
                      className="absolute bottom-0 w-3/4 bg-gradient-to-t from-green-500 to-green-400 rounded-t-lg opacity-80"
                      style={{ height: `${(day.profit / maxProfit) * 50}px` }}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Summary */}
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="text-gray-600">Avg Daily Sales</div>
            <div className="font-bold text-gray-900">
              <SensitiveValue value={totalSales / salesTrend.length} />
            </div>
          </div>
          <div className="bg-green-50 p-3 rounded-lg">
            <div className="text-green-700">Transactions</div>
            <div className="font-bold text-green-900">
              {salesTrend.reduce((sum, d) => sum + d.transactions, 0)}
            </div>
          </div>
        </div>
      </div>
    );
  };

  // Inventory Status Component
  const InventoryStatus = () => {
    const lowStockProducts = getLowStockProducts();
    const outOfStockCount = products.filter(p => p.stockQuantity === 0).length;

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-gray-50 p-3 rounded-lg">
            <div className="text-sm text-gray-600">Value</div>
            <div className="text-lg font-bold text-gray-900">
              <SensitiveValue value={dashboardData.inventoryValue} />
            </div>
          </div>
          <div className="bg-green-50 p-3 rounded-lg">
            <div className="text-sm text-green-700">Potential</div>
            <div className="text-lg font-bold text-green-900">
              <SensitiveValue value={dashboardData.potentialRevenue} />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          {[
            { label: 'Products', value: dashboardData.totalProducts, color: 'gray' },
            { label: 'In Stock', value: dashboardData.totalProducts - outOfStockCount, color: 'green' },
            { label: 'Low Stock', value: lowStockProducts.length, color: 'yellow' },
            { label: 'Out of Stock', value: outOfStockCount, color: 'red' }
          ].map((item, idx) => (
            <div key={idx} className="flex justify-between items-center p-2 hover:bg-gray-50 rounded">
              <span className="text-sm text-gray-700">{item.label}</span>
              <span className={`font-medium text-${item.color}-600`}>
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {lowStockProducts.length > 0 && (
          <div className="p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center mb-2">
              <AlertCircle className="w-4 h-4 text-yellow-600 mr-2" />
              <p className="text-sm font-medium text-yellow-800">Stock Alerts</p>
            </div>
            <div className="space-y-1">
              {lowStockProducts.slice(0, 2).map(product => (
                <div key={product.id} className="flex justify-between items-center text-xs">
                  <span className="text-yellow-700 truncate">{product.name}</span>
                  <span className="font-medium text-yellow-800">
                    {product.stockQuantity} left
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Activity Item Component
  const ActivityItem = ({ activity }) => (
    <div className="flex items-center justify-between p-3 hover:bg-gray-50 rounded-lg transition-colors group">
      <div className="flex items-center space-x-3">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center ${activity.type === 'sale' ? 'bg-green-100' : 'bg-blue-100'}`}>
          <span className="text-sm">💰</span>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{activity.title}</p>
          <p className="text-xs text-gray-500">
            {formatTime(activity.timestamp)} • {activity.items} items
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="text-sm font-semibold text-gray-900">
          <SensitiveValue value={activity.amount} />
        </p>
      </div>
    </div>
  );

  // Sales History Component
  const SalesHistorySection = () => {
    const displayHistory = showAllHistory ? filteredSalesHistory : filteredSalesHistory.slice(0, 5);

    return (
      <div className="bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-medium text-gray-900">Sales History</h2>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-gray-600">{historySummary.count} sales</span>
            <button
              onClick={exportSalesHistory}
              className="flex items-center px-3 py-1 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg"
            >
              <Download className="w-4 h-4 mr-1" />
              Export
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-4">
          <div>
            <input
              type="text"
              value={historySearch}
              onChange={(e) => setHistorySearch(e.target.value)}
              placeholder="Search sales..."
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <input
              type="date"
              value={historyDateFilter}
              onChange={(e) => setHistoryDateFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            />
          </div>
          <div>
            <select
              value={historyPaymentFilter}
              onChange={(e) => setHistoryPaymentFilter(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg"
            >
              <option value="all">All Payments</option>
              <option value="cash">Cash</option>
              <option value="card">Card</option>
              <option value="mobile">Mobile Money</option>
            </select>
          </div>
          <div className="flex space-x-2">
            <select
              value={sortHistoryBy}
              onChange={(e) => setSortHistoryBy(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg"
            >
              <option value="date">Sort by Date</option>
              <option value="amount">Sort by Amount</option>
              <option value="profit">Sort by Profit</option>
            </select>
            <button
              onClick={() => setSortHistoryOrder(sortHistoryOrder === 'desc' ? 'asc' : 'desc')}
              className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              {sortHistoryOrder === 'desc' ? '↓' : '↑'}
            </button>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          <div className="bg-gray-50 p-3 rounded-lg">
            <p className="text-xs text-gray-600">Total Sales</p>
            <p className="font-bold text-gray-900">
              <SensitiveValue value={historySummary.totalAmount} />
            </p>
          </div>
          <div className="bg-green-50 p-3 rounded-lg">
            <p className="text-xs text-green-700">Total Profit</p>
            <p className="font-bold text-green-900">
              <SensitiveValue value={historySummary.totalProfit} />
            </p>
          </div>
          <div className="bg-blue-50 p-3 rounded-lg">
            <p className="text-xs text-blue-700">Avg Sale</p>
            <p className="font-bold text-blue-900">
              <SensitiveValue value={historySummary.averageAmount} />
            </p>
          </div>
          <div className="bg-purple-50 p-3 rounded-lg">
            <p className="text-xs text-purple-700">Items Sold</p>
            <p className="font-bold text-purple-900">{historySummary.totalItems}</p>
          </div>
        </div>

        {/* Sales List */}
        <div className="space-y-3">
          {displayHistory.length > 0 ? (
            displayHistory.map((sale) => (
              <div key={sale.id} className="border border-gray-200 rounded-lg p-3 hover:bg-gray-50">
                <div className="flex justify-between items-start mb-2">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                        sale.paymentMethod === 'cash' ? 'bg-green-100 text-green-800' :
                        sale.paymentMethod === 'card' ? 'bg-blue-100 text-blue-800' :
                        'bg-purple-100 text-purple-800'
                      }`}>
                        {sale.paymentMethod?.toUpperCase() || 'CASH'}
                      </span>
                      <span className="text-xs text-gray-500">
                        #{sale.id?.slice(-8)}
                      </span>
                    </div>
                    <p className="font-medium text-gray-900">{sale.customerName || 'Walk-in Customer'}</p>
                    <p className="text-xs text-gray-500">
                      {formatDateTime(sale.createdAt)} • {sale.items?.length || 0} items
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-bold text-gray-900">
                      <SensitiveValue value={sale.totalAmount} />
                    </p>
                    {sale.totalProfit > 0 && (
                      <p className="text-xs text-green-600">
                        Profit: <SensitiveValue value={sale.totalProfit} />
                      </p>
                    )}
                  </div>
                </div>
                
                {/* Items Preview */}
                {sale.items && sale.items.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-gray-100">
                    <div className="space-y-1">
                      {sale.items.slice(0, 2).map((item, idx) => (
                        <div key={idx} className="flex justify-between items-center text-xs">
                          <span className="text-gray-700 truncate">{item.name}</span>
                          <div className="flex items-center space-x-2">
                            <span className="text-gray-600">x{item.quantity}</span>
                            <span className="font-medium text-gray-900">
                              <SensitiveValue value={item.totalPrice} />
                            </span>
                          </div>
                        </div>
                      ))}
                      {sale.items.length > 2 && (
                        <p className="text-xs text-gray-500 text-center">
                          +{sale.items.length - 2} more items
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))
          ) : (
            <div className="text-center py-8">
              <Receipt className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <p className="text-gray-500">No sales found</p>
              {historySearch || historyDateFilter || historyPaymentFilter !== 'all' ? (
                <p className="text-sm text-gray-400 mt-1">Try adjusting your filters</p>
              ) : (
                <p className="text-sm text-gray-400 mt-1">Sales will appear here</p>
              )}
            </div>
          )}
        </div>

        {/* Show More/Less Button */}
        {filteredSalesHistory.length > 5 && (
          <div className="mt-4 text-center">
            <button
              onClick={() => setShowAllHistory(!showAllHistory)}
              className="px-4 py-2 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg"
            >
              {showAllHistory ? (
                <>
                  <ChevronUp className="w-4 h-4 inline mr-1" />
                  Show Less
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4 inline mr-1" />
                  Show All ({filteredSalesHistory.length} sales)
                </>
              )}
            </button>
          </div>
        )}
      </div>
    );
  };

  if (loading && recentActivities.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gray-50">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 text-gray-400 animate-spin mx-auto" />
          <p className="mt-3 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  const quickActions = [
    { id: 'sales', label: 'New Sale', icon: ShoppingCart, color: 'green', path: '/sales' },
    { id: 'products', label: 'Products', icon: Package, color: 'blue', path: '/products' },
    { id: 'customers', label: 'Customers', icon: Users, color: 'indigo', path: '/customers' }
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      {/* Header */}
      <div className="mb-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-600 mt-1">
              {getGreeting()}, {user?.fullName || 'User'}
            </p>
          </div>
          
          <div className="flex items-center space-x-3 mt-3 md:mt-0">
            <button
              onClick={() => setShowSensitiveData(!showSensitiveData)}
              className="flex items-center px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded-lg"
            >
              {showSensitiveData ? (
                <>
                  <EyeOff className="w-4 h-4 mr-2" />
                  Hide Values
                </>
              ) : (
                <>
                  <Eye className="w-4 h-4 mr-2" />
                  Show Values
                </>
              )}
            </button>
            <button
              onClick={refreshDashboard}
              disabled={loading}
              className="flex items-center px-3 py-1.5 text-sm bg-gray-900 text-white rounded-lg hover:bg-black disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 mr-2 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Syncing' : 'Refresh'}
            </button>
          </div>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-green-50 rounded-lg">
                <ShoppingCart className="w-5 h-5 text-green-600" />
              </div>
              <span className="text-xs text-gray-500">Today</span>
            </div>
            <p className="text-sm text-gray-600 mb-1">Sales</p>
            <p className="text-xl font-bold text-gray-900">
              <SensitiveValue value={dashboardData.todaySales} />
            </p>
            <div className="flex items-center mt-2">
              <TrendingUpIcon className={`w-4 h-4 mr-1 ${dashboardData.todaySales > 0 ? 'text-green-500' : 'text-gray-400'}`} />
              <span className="text-xs text-gray-500">
                {dashboardData.totalTransactions} transactions
              </span>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-blue-50 rounded-lg">
                <DollarSign className="w-5 h-5 text-blue-600" />
              </div>
              <span className="text-xs text-gray-500">Today</span>
            </div>
            <p className="text-sm text-gray-600 mb-1">Profit</p>
            <p className="text-xl font-bold text-gray-900">
              <SensitiveValue value={dashboardData.todayProfit} />
            </p>
            <div className="flex items-center mt-2">
              <TrendingUpIcon className={`w-4 h-4 mr-1 ${dashboardData.todayProfit > 0 ? 'text-green-500' : 'text-gray-400'}`} />
              <span className="text-xs text-gray-500">
                {dashboardData.profitMargin.toFixed(1)}% margin
              </span>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="p-2 bg-purple-50 rounded-lg">
                <BarChart3 className="w-5 h-5 text-purple-600" />
              </div>
              <span className="text-xs text-gray-500">Today</span>
            </div>
            <p className="text-sm text-gray-600 mb-1">Avg Transaction</p>
            <p className="text-xl font-bold text-gray-900">
              <SensitiveValue value={dashboardData.averageTransaction} />
            </p>
            <div className="flex items-center mt-2">
              <TrendingUpIcon className={`w-4 h-4 mr-1 ${dashboardData.averageTransaction > 50 ? 'text-green-500' : 'text-gray-400'}`} />
              <span className="text-xs text-gray-500">
                {dashboardData.totalTransactions} total
              </span>
            </div>
          </div>

          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex items-center justify-between mb-3">
              <div className={`p-2 rounded-lg ${dashboardData.lowStockItems > 0 ? 'bg-red-50' : 'bg-green-50'}`}>
                <Package className={`w-5 h-5 ${dashboardData.lowStockItems > 0 ? 'text-red-600' : 'text-green-600'}`} />
              </div>
              <span className="text-xs text-gray-500">Inventory</span>
            </div>
            <p className="text-sm text-gray-600 mb-1">Stock Status</p>
            <p className="text-xl font-bold text-gray-900">
              {dashboardData.lowStockItems}
            </p>
            <div className="flex items-center mt-2">
              <AlertCircle className="w-4 h-4 mr-1 text-yellow-500" />
              <span className="text-xs text-gray-500">
                {dashboardData.lowStockItems > 0 ? 'Needs attention' : 'All good'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content - Sales Trend & Inventory */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Sales Trend */}
        <div className="lg:col-span-2 bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-medium text-gray-900">Sales Performance</h2>
            <div className="text-sm text-gray-600">
              Updated: {formatTime(lastRefresh)}
            </div>
          </div>
          <SalesTrendChart />
        </div>

        {/* Inventory Status */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-medium text-gray-900">Inventory</h2>
            <span className="text-sm text-gray-600">{dashboardData.totalProducts} items</span>
          </div>
          <InventoryStatus />
        </div>
      </div>

      {/* Sales History Section */}
      <div className="mb-6">
        <SalesHistorySection />
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Activity */}
        <div className="bg-white rounded-lg border border-gray-200 p-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-medium text-gray-900">Recent Activity</h2>
            <button
              onClick={() => window.location.href = '/sales'}
              className="text-sm text-blue-600 hover:text-blue-800 flex items-center"
            >
              View all
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          </div>
          <div className="space-y-2">
            {recentActivities.length > 0 ? (
              recentActivities.map(activity => (
                <ActivityItem key={activity.id} activity={activity} />
              ))
            ) : (
              <div className="text-center py-6">
                <Calendar className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                <p className="text-sm text-gray-500">No recent activity</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions & Best Seller */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <h2 className="font-medium text-gray-900 mb-4">Quick Actions</h2>
            <div className="grid grid-cols-3 gap-3">
              {quickActions.map(action => (
                <button 
                  key={action.id}
                  onClick={() => window.location.href = action.path}
                  className="group p-3 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors flex flex-col items-center"
                >
                  <div className={`p-2 rounded-lg mb-2 bg-${action.color}-50`}>
                    <action.icon className={`w-5 h-5 text-${action.color}-600`} />
                  </div>
                  <span className="text-xs font-medium text-gray-700">
                    {action.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Best Seller */}
          <div className="bg-white rounded-lg border border-gray-200 p-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="font-medium text-gray-900">Best Seller</h2>
              <span className="text-xs bg-gray-100 text-gray-800 px-2 py-1 rounded">
                #{bestSellingProduct.quantity} sold
              </span>
            </div>
            <div className="space-y-3">
              <div>
                <p className="text-lg font-bold text-gray-900">{bestSellingProduct.name}</p>
                <p className="text-sm text-gray-600">
                  Revenue: <SensitiveValue value={bestSellingProduct.revenue} />
                </p>
              </div>
              {bestSellingProduct.quantity > 0 && (
                <div className="bg-green-50 border border-green-200 rounded-lg p-3">
                  <div className="flex items-center">
                    <TrendingUpIcon className="w-4 h-4 text-green-600 mr-2" />
                    <span className="text-sm font-medium text-green-800">
                      {bestSellingProduct.quantity > 10 ? 'Top performer' : 'Steady seller'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Target Progress */}
      {/* <div className="mt-6 bg-white rounded-lg border border-gray-200 p-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="font-medium text-gray-900">Daily Target</h3>
          <span className="text-sm text-gray-600">
            {dashboardData.targetAchievement.toFixed(1)}% complete
          </span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-2">
          <div
            className={`h-2 rounded-full ${
              dashboardData.targetAchievement >= 100 ? 'bg-green-500' :
              dashboardData.targetAchievement >= 75 ? 'bg-yellow-500' : 'bg-blue-500'
            }`}
            style={{ width: `${Math.min(dashboardData.targetAchievement, 100)}%` }}
          />
        </div>
        <div className="flex justify-between text-sm text-gray-600 mt-2">
          <span>
            <SensitiveValue value={dashboardData.todaySales} />
          </span>
          <span>
            <SensitiveValue value={dailyTarget} />
          </span>
        </div> */}
      {/* </div> */}
    </div>
  );
};
  
export default Dashboard;