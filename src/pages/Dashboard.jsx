import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSales } from '../context/SalesContext';
import { useProducts } from '../hooks/useProducts';
import StatsCard from '../components/ui/StatsCard';
import { formatCurrency, formatDate, formatTime, formatNumber } from '../utils/formatters';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { 
  TrendingUp, 
  TrendingDown, 
  RefreshCw, 
  Eye, 
  EyeOff,
  Package,
  Users,
  ShoppingCart,
  BarChart3,
  Calendar,
  DollarSign,
  AlertCircle,
  Star,
  Clock,
  CheckCircle,
  ArrowRight,
  MoreVertical
} from 'lucide-react';

// Constants
const DASHBOARD_STORAGE_KEYS = {
  SALES: 'pos_sales',
  PRODUCTS: 'pos_products',
  EMPLOYEES: 'pos_employees',
  PAYMENTS: 'pos_payments',
  DASHBOARD_CACHE: 'pos_dashboard_cache',
  ACTIVITIES: 'pos_recent_activities'
};

const QUICK_ACTIONS = [
  { id: 'newSale', label: 'New Sale', icon: ShoppingCart, color: 'green', path: '/sales' },
  { id: 'products', label: 'Manage Products', icon: Package, color: 'blue', path: '/products' },
  { id: 'reports', label: 'View Reports', icon: BarChart3, color: 'purple', path: '/insights' },
  { id: 'employees', label: 'Employees', icon: Users, color: 'yellow', path: '/employees' },
  { id: 'inventory', label: 'Inventory', icon: Package, color: 'orange', path: '/inventory' },
  { id: 'customers', label: 'Customers', icon: Users, color: 'indigo', path: '/customers' }
];

const Dashboard = () => {
  const { user } = useAuth();
  const { cart, recentSale, dailyTarget } = useSales();
  const { products, getLowStockProducts, loading: productsLoading } = useProducts();
  
  // State
  const [dashboardData, setDashboardData] = useState({
    todaySales: 0,
    todayProfit: 0,
    totalTransactions: 0,
    lowStockItems: 0,
    averageTransaction: 0,
    bestSellingProduct: { name: 'None', quantity: 0, revenue: 0 },
    profitMargin: 0,
    targetAchievement: 0,
    totalProducts: 0,
    totalCustomers: 0,
    averageProfitPerSale: 0
  });

  const [recentActivities, setRecentActivities] = useState([]);
  const [salesTrend, setSalesTrend] = useState([]);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [showSensitiveData, setShowSensitiveData] = useState(false);
  const [timeRange, setTimeRange] = useState('week'); // 'day', 'week', 'month'
  const [performanceMetrics, setPerformanceMetrics] = useState({
    conversionRate: 0,
    inventoryTurnover: 0,
    customerRetention: 0
  });

  // Custom hooks
  const { getItem, setItem } = useLocalStorage();

  // Memoized calculations
  const lowStockProducts = useMemo(() => getLowStockProducts(), [products, getLowStockProducts]);
  const outOfStockCount = useMemo(() => 
    products.filter(p => p.stockQuantity === 0).length, 
    [products]
  );

  // Load all data from localStorage
  useEffect(() => {
    const loadAllData = async () => {
      setLoading(true);
      try {
        await Promise.all([
          loadSalesData(),
          loadProductsData(),
          loadEmployeesData(),
          generateRealTimeInsights()
        ]);
        generateSalesTrend(timeRange);
      } catch (error) {
        console.error('Error loading dashboard:', error);
      } finally {
        setLoading(false);
      }
    };

    loadAllData();
    const interval = setInterval(() => refreshDashboard(), 300000); // 5 minutes
    return () => clearInterval(interval);
  }, [timeRange]);

  // Update on new sale
  useEffect(() => {
    if (recentSale) {
      handleNewSale(recentSale);
    }
  }, [recentSale]);

  const loadSalesData = useCallback(async () => {
    const sales = getItem(DASHBOARD_STORAGE_KEYS.SALES) || [];
    const today = new Date().toDateString();
    
    // Today's data
    const todaySales = sales.filter(sale => 
      new Date(sale.createdAt).toDateString() === today
    );

    // Calculate metrics
    const todaySalesAmount = todaySales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
    const todayProfitAmount = todaySales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);
    const avgTransaction = todaySales.length > 0 ? todaySalesAmount / todaySales.length : 0;
    const profitMargin = todaySalesAmount > 0 ? (todayProfitAmount / todaySalesAmount) * 100 : 0;

    // Find best selling product
    const productSalesMap = {};
    sales.forEach(sale => {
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

    // Target achievement
    const targetAchievement = dailyTarget > 0 ? (todaySalesAmount / dailyTarget) * 100 : 0;

    setDashboardData(prev => ({
      ...prev,
      todaySales: todaySalesAmount,
      todayProfit: todayProfitAmount,
      totalTransactions: sales.length,
      averageTransaction: avgTransaction,
      bestSellingProduct: bestSeller,
      profitMargin,
      targetAchievement,
      averageProfitPerSale: todaySales.length > 0 ? todayProfitAmount / todaySales.length : 0
    }));

    // Load recent activities
    const activities = getItem(DASHBOARD_STORAGE_KEYS.ACTIVITIES) || [];
    if (activities.length === 0) {
      // Generate initial activities from sales
      const recentSalesActivities = sales.slice(0, 10).map(sale => ({
        id: `activity-${sale.id}`,
        type: 'sale',
        title: `Sale #${sale.id.slice(-6)}`,
        amount: sale.totalAmount,
        items: sale.items?.length || 0,
        profit: sale.totalProfit || 0,
        timestamp: sale.createdAt || new Date().toISOString(),
        icon: '💰'
      }));
      setRecentActivities(recentSalesActivities);
      setItem(DASHBOARD_STORAGE_KEYS.ACTIVITIES, recentSalesActivities);
    } else {
      setRecentActivities(activities.slice(0, 10));
    }
  }, [getItem, setItem, dailyTarget]);

  const loadProductsData = useCallback(() => {
    const products = getItem(DASHBOARD_STORAGE_KEYS.PRODUCTS) || [];
    setDashboardData(prev => ({
      ...prev,
      totalProducts: products.length,
      lowStockItems: lowStockProducts.length
    }));
  }, [getItem, lowStockProducts.length]);

  const loadEmployeesData = useCallback(() => {
    const employees = getItem(DASHBOARD_STORAGE_KEYS.EMPLOYEES) || [];
    const payments = getItem(DASHBOARD_STORAGE_KEYS.PAYMENTS) || [];
    
    // Calculate total customers (simulated)
    const sales = getItem(DASHBOARD_STORAGE_KEYS.SALES) || [];
    const uniqueCustomers = new Set(sales.map(sale => sale.customerId || sale.transactionId)).size;
    
    setDashboardData(prev => ({
      ...prev,
      totalEmployees: employees.length,
      totalCustomers: uniqueCustomers,
      totalPayments: payments.reduce((sum, p) => sum + (p.amount || 0), 0)
    }));
  }, [getItem]);

  const generateRealTimeInsights = useCallback(() => {
    const sales = getItem(DASHBOARD_STORAGE_KEYS.SALES) || [];
    const products = getItem(DASHBOARD_STORAGE_KEYS.PRODUCTS) || [];
    
    if (sales.length === 0 || products.length === 0) return;

    // Calculate conversion rate (simulated)
    const totalVisitors = Math.floor(sales.length * 1.5) + 10; // Simulate visitors
    const conversionRate = sales.length > 0 ? (sales.length / totalVisitors) * 100 : 0;

    // Calculate inventory turnover (simulated)
    const totalCost = products.reduce((sum, p) => sum + (p.costPrice * p.stockQuantity), 0);
    const totalSales = sales.reduce((sum, sale) => sum + sale.totalAmount, 0);
    const inventoryTurnover = totalCost > 0 ? totalSales / totalCost : 0;

    // Customer retention (simulated)
    const repeatCustomers = Math.floor(sales.length * 0.3); // 30% repeat customers
    const customerRetention = repeatCustomers > 0 ? (repeatCustomers / sales.length) * 100 : 0;

    setPerformanceMetrics({
      conversionRate: parseFloat(conversionRate.toFixed(1)),
      inventoryTurnover: parseFloat(inventoryTurnover.toFixed(2)),
      customerRetention: parseFloat(customerRetention.toFixed(1))
    });
  }, [getItem]);

  const generateSalesTrend = useCallback((range) => {
    const sales = getItem(DASHBOARD_STORAGE_KEYS.SALES) || [];
    
    let days = 7; // Default week
    if (range === 'day') days = 1;
    if (range === 'month') days = 30;
    
    const trendData = Array.from({ length: days }, (_, i) => {
      const date = new Date();
      date.setDate(date.getDate() - (days - 1 - i));
      const dateStr = date.toDateString();
      
      const daySales = sales.filter(sale => 
        new Date(sale.createdAt).toDateString() === dateStr
      );
      
      const dayTotal = daySales.reduce((sum, sale) => sum + (sale.totalAmount || 0), 0);
      const dayProfit = daySales.reduce((sum, sale) => sum + (sale.totalProfit || 0), 0);
      const transactionCount = daySales.length;
      
      return {
        date: dateStr,
        day: date.toLocaleDateString('en-US', { weekday: 'short' }),
        dateFull: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        sales: dayTotal,
        profit: dayProfit,
        transactions: transactionCount,
        profitMargin: dayTotal > 0 ? (dayProfit / dayTotal) * 100 : 0
      };
    });

    setSalesTrend(trendData);
  }, [getItem]);

  const handleNewSale = useCallback((sale) => {
    const newActivity = {
      id: `activity-${Date.now()}`,
      type: 'sale',
      title: `Sale #${sale.id?.slice(-6) || 'NEW'}`,
      amount: sale.totalAmount || 0,
      items: sale.items?.length || 0,
      profit: sale.totalProfit || 0,
      timestamp: new Date().toISOString(),
      icon: '💰',
      employee: sale.cashierName || 'Cashier'
    };
    
    setRecentActivities(prev => {
      const updated = [newActivity, ...prev].slice(0, 10);
      setItem(DASHBOARD_STORAGE_KEYS.ACTIVITIES, updated);
      return updated;
    });

    refreshDashboard();
  }, [setItem]);

  const refreshDashboard = useCallback(() => {
    setLoading(true);
    setTimeout(() => {
      loadSalesData();
      loadProductsData();
      loadEmployeesData();
      generateRealTimeInsights();
      generateSalesTrend(timeRange);
      setLastRefresh(new Date());
      setLoading(false);
    }, 500);
  }, [loadSalesData, loadProductsData, loadEmployeesData, generateRealTimeInsights, generateSalesTrend, timeRange]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const getTrendIndicator = (current, previous) => {
    if (current > previous) return { direction: 'up', color: 'green' };
    if (current < previous) return { direction: 'down', color: 'red' };
    return { direction: 'neutral', color: 'gray' };
  };

  const handleQuickAction = (actionId) => {
    const action = QUICK_ACTIONS.find(a => a.id === actionId);
    if (action) {
      window.location.href = action.path;
    }
  };

  // Blurred value component for sensitive data
  const SensitiveValue = ({ value, isCurrency = true, className = '' }) => {
    if (showSensitiveData) {
      return (
        <span className={`font-bold ${className}`}>
          {isCurrency ? formatCurrency(value) : formatNumber(value)}
        </span>
      );
    }
    
    return (
      <div className="relative">
        <span className="blur-sm font-bold">
          {isCurrency ? formatCurrency(value) : formatNumber(value)}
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

  // Enhanced Sales Trend Chart
  const SalesTrendChart = () => {
    const maxSales = Math.max(...salesTrend.map(d => d.sales), 1);
    const maxProfit = Math.max(...salesTrend.map(d => d.profit), 1);
    
    return (
      <div className="space-y-4">
        <div className="flex justify-between items-center">
          <div className="flex space-x-2">
            {['day', 'week', 'month'].map(range => (
              <button
                key={range}
                onClick={() => {
                  setTimeRange(range);
                  generateSalesTrend(range);
                }}
                className={`px-3 py-1 text-sm rounded-full capitalize ${
                  timeRange === range
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
          <div className="text-sm text-gray-500">
            Total: {formatCurrency(salesTrend.reduce((sum, d) => sum + d.sales, 0))}
          </div>
        </div>

        {salesTrend.some(d => d.sales > 0) ? (
          <div className="space-y-6">
            {/* Sales Bars */}
            <div className="space-y-4">
              <div className="text-sm font-medium text-gray-700">Sales Revenue</div>
              <div className="flex items-end space-x-2 h-40">
                {salesTrend.map((day, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center">
                    <div className="text-xs text-gray-500 mb-1">{day.day}</div>
                    <div className="relative w-full flex justify-center">
                      <div
                        className="w-3/4 bg-gradient-to-t from-blue-500 to-blue-400 rounded-t-lg transition-all duration-300 hover:opacity-90 cursor-pointer"
                        style={{ height: `${(day.sales / maxSales) * 120}px` }}
                        title={`${day.dateFull}: ${formatCurrency(day.sales)}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Profit Overlay */}
            <div className="space-y-4">
              <div className="text-sm font-medium text-gray-700">Profit Margin</div>
              <div className="flex items-end space-x-2 h-20">
                {salesTrend.map((day, idx) => (
                  <div key={idx} className="flex-1 flex flex-col items-center">
                    <div className="relative w-full flex justify-center">
                      <div
                        className={`w-3/4 rounded-t-lg transition-all duration-300 ${
                          day.profitMargin > 20 
                            ? 'bg-gradient-to-t from-green-500 to-green-400' 
                            : day.profitMargin > 10
                            ? 'bg-gradient-to-t from-yellow-500 to-yellow-400'
                            : 'bg-gradient-to-t from-red-500 to-red-400'
                        }`}
                        style={{ height: `${Math.min(day.profitMargin * 2, 100)}px` }}
                        title={`${day.profitMargin.toFixed(1)}% margin`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Summary */}
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="bg-blue-50 p-3 rounded-lg">
                <div className="text-blue-700">Avg Daily Sales</div>
                <div className="font-bold text-blue-900">
                  {formatCurrency(salesTrend.reduce((sum, d) => sum + d.sales, 0) / salesTrend.length)}
                </div>
              </div>
              <div className="bg-green-50 p-3 rounded-lg">
                <div className="text-green-700">Avg Profit Margin</div>
                <div className="font-bold text-green-900">
                  {salesTrend.filter(d => d.sales > 0).length > 0
                    ? `${(salesTrend.reduce((sum, d) => sum + d.profitMargin, 0) / 
                        salesTrend.filter(d => d.sales > 0).length).toFixed(1)}%`
                    : '0%'}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="text-center py-12">
            <BarChart3 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
            <p className="text-gray-500 font-medium">No sales data available</p>
            <p className="text-sm text-gray-400 mt-1">Make your first sale to see trends</p>
          </div>
        )}
      </div>
    );
  };

  // Enhanced Inventory Status
  const InventoryStatus = () => {
    const inventoryValue = products.reduce((sum, p) => 
      sum + (p.costPrice * p.stockQuantity), 0
    );
    
    const potentialRevenue = products.reduce((sum, p) => 
      sum + (p.sellingPrice * p.stockQuantity), 0
    );

    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-700">Inventory Value</p>
                <p className="text-2xl font-bold text-blue-900">
                  {showSensitiveData ? formatCurrency(inventoryValue) : '****'}
                </p>
              </div>
              <Package className="w-8 h-8 text-blue-600" />
            </div>
          </div>
          
          <div className="bg-gradient-to-br from-green-50 to-green-100 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-green-700">Potential Revenue</p>
                <p className="text-2xl font-bold text-green-900">
                  {showSensitiveData ? formatCurrency(potentialRevenue) : '****'}
                </p>
              </div>
              <DollarSign className="w-8 h-8 text-green-600" />
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {[
            { label: 'Total Products', value: products.length, color: 'gray' },
            { label: 'In Stock', value: products.length - outOfStockCount, color: 'green' },
            { label: 'Low Stock', value: lowStockProducts.length, color: 'yellow' },
            { label: 'Out of Stock', value: outOfStockCount, color: 'red' }
          ].map((item, idx) => (
            <div key={idx} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
              <span className={`text-sm font-medium text-${item.color}-700`}>
                {item.label}
              </span>
              <span className={`font-bold text-${item.color}-900`}>
                {item.value}
              </span>
            </div>
          ))}
        </div>

        {lowStockProducts.length > 0 && (
          <div className="mt-4 p-4 bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg">
            <div className="flex items-center mb-3">
              <AlertCircle className="w-5 h-5 text-yellow-600 mr-2" />
              <p className="text-sm font-medium text-yellow-800">Low Stock Alert</p>
            </div>
            <div className="space-y-2">
              {lowStockProducts.slice(0, 3).map(product => (
                <div key={product.id} className="flex justify-between items-center text-sm">
                  <span className="text-yellow-700 truncate">{product.name}</span>
                  <span className="font-medium text-yellow-800 bg-yellow-100 px-2 py-1 rounded">
                    {product.stockQuantity} left (min: {product.minStockLevel || 5})
                  </span>
                </div>
              ))}
              {lowStockProducts.length > 3 && (
                <p className="text-xs text-yellow-600 text-center mt-2">
                  +{lowStockProducts.length - 3} more need restocking
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  // Enhanced Performance Metrics
  const PerformanceMetrics = () => {
    const bestSeller = dashboardData.bestSellingProduct;
    const avgProfitPerSale = dashboardData.averageProfitPerSale;
    
    return (
      <div className="space-y-4">
        {/* Best Selling Product */}
        <div className="bg-gradient-to-r from-purple-50 to-pink-50 border border-purple-200 rounded-lg p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center">
              <Star className="w-5 h-5 text-purple-600 mr-2" />
              <h3 className="font-medium text-purple-800">Best Selling Product</h3>
            </div>
            <span className="text-xs bg-purple-100 text-purple-800 px-2 py-1 rounded">
              #{bestSeller.quantity} sold
            </span>
          </div>
          <p className="text-lg font-bold text-purple-900 mb-1">{bestSeller.name}</p>
          <div className="flex justify-between text-sm">
            <span className="text-purple-700">Revenue:</span>
            <span className="font-semibold text-purple-900">
              {showSensitiveData ? formatCurrency(bestSeller.revenue) : '****'}
            </span>
          </div>
          <div className="mt-2 text-xs text-purple-600">
            {bestSeller.quantity > 10 ? '🔥 Hot seller' : 'Steady performer'}
          </div>
        </div>

        {/* Profit Metrics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-green-50 border border-green-200 rounded-lg p-3">
            <p className="text-sm font-medium text-green-700">Avg Profit/Sale</p>
            <p className="text-xl font-bold text-green-900">
              <SensitiveValue value={avgProfitPerSale} />
            </p>
            <p className="text-xs text-green-600 mt-1">
              {avgProfitPerSale > 100 ? 'Excellent' : avgProfitPerSale > 50 ? 'Good' : 'Needs improvement'}
            </p>
          </div>
          
          <div className={`border rounded-lg p-3 ${
            dashboardData.profitMargin > 20 
              ? 'bg-green-50 border-green-200' 
              : dashboardData.profitMargin > 10
              ? 'bg-yellow-50 border-yellow-200'
              : 'bg-red-50 border-red-200'
          }`}>
            <p className="text-sm font-medium text-gray-700">Profit Margin</p>
            <p className="text-xl font-bold">
              <SensitiveValue value={dashboardData.profitMargin} isCurrency={false} />
              <span className="text-sm">%</span>
            </p>
            <p className="text-xs text-gray-600 mt-1">
              {dashboardData.profitMargin > 20 ? 'High margin' : 
               dashboardData.profitMargin > 10 ? 'Moderate margin' : 'Low margin'}
            </p>
          </div>
        </div>

        {/* Additional Metrics */}
        <div className="space-y-2">
          {[
            { label: 'Conversion Rate', value: `${performanceMetrics.conversionRate}%`, 
              color: performanceMetrics.conversionRate > 2 ? 'green' : 'yellow' },
            { label: 'Inventory Turnover', value: performanceMetrics.inventoryTurnover, 
              color: performanceMetrics.inventoryTurnover > 3 ? 'green' : 'yellow' },
            { label: 'Customer Retention', value: `${performanceMetrics.customerRetention}%`, 
              color: performanceMetrics.customerRetention > 40 ? 'green' : 'yellow' }
          ].map((metric, idx) => (
            <div key={idx} className="flex justify-between items-center p-2 bg-gray-50 rounded">
              <span className="text-sm text-gray-700">{metric.label}</span>
              <span className={`font-medium text-${metric.color}-600`}>{metric.value}</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  // Activity Item Component
  const ActivityItem = ({ activity }) => (
    <div className="flex items-center justify-between p-4 hover:bg-gray-50 rounded-lg transition-colors group">
      <div className="flex items-center space-x-4">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
          activity.type === 'sale' ? 'bg-green-100' : 
          activity.type === 'restock' ? 'bg-blue-100' : 'bg-purple-100'
        }`}>
          <span className="text-lg">{activity.icon || '📊'}</span>
        </div>
        <div>
          <p className="font-medium text-gray-900">{activity.title}</p>
          <p className="text-sm text-gray-500">
            {formatTime(activity.timestamp)} • {activity.items} items
            {activity.employee && ` • ${activity.employee}`}
          </p>
        </div>
      </div>
      <div className="text-right">
        <p className="font-semibold text-green-600">
          <SensitiveValue value={activity.amount} />
        </p>
        <p className="text-xs text-gray-500 flex items-center">
          {activity.profit > 0 && (
            <>
              <TrendingUp className="w-3 h-3 mr-1 text-green-500" />
              {showSensitiveData ? formatCurrency(activity.profit) : '****'} profit
            </>
          )}
        </p>
      </div>
    </div>
  );

  if (loading && recentActivities.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <RefreshCw className="w-12 h-12 text-blue-600 animate-spin mx-auto" />
          <p className="mt-4 text-lg font-medium text-gray-700">Loading Dashboard...</p>
          <p className="text-sm text-gray-500 mt-2">Syncing data from all modules</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 p-4 md:p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
          <div>
            <div className="flex items-center space-x-3 mb-2">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Dashboard</h1>
              <button
                onClick={() => setShowSensitiveData(!showSensitiveData)}
                className="flex items-center px-3 py-1 bg-gray-100 hover:bg-gray-200 rounded-full text-sm transition-colors"
              >
                {showSensitiveData ? (
                  <>
                    <EyeOff className="w-4 h-4 mr-2" />
                    Hide Sensitive Data
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4 mr-2" />
                    Show Sensitive Data
                  </>
                )}
              </button>
            </div>
            <p className="text-gray-600">
              {getGreeting()}, <span className="font-medium text-blue-600">{user?.fullName || 'User'}</span>!
              Here's what's happening with your business today.
            </p>
          </div>
          
          <div className="flex items-center space-x-3 mt-4 lg:mt-0">
            <span className="text-sm text-gray-500 flex items-center">
              <Clock className="w-4 h-4 mr-1" />
              Updated: {formatTime(lastRefresh)}
            </span>
            <button
              onClick={refreshDashboard}
              disabled={loading}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 
                       disabled:opacity-50 disabled:cursor-not-allowed transition-colors 
                       flex items-center space-x-2"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Syncing...' : 'Refresh Data'}</span>
            </button>
          </div>
        </div>

      {/* Stats Grid */}
<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
  <StatsCard
    title="Today's Sales"
    value={<SensitiveValue value={dashboardData.todaySales} />}
    subtitle={`${dashboardData.totalTransactions} transactions`}
    trend={{
      direction: dashboardData.todaySales > 0 ? 'up' : 'neutral',
      value: dashboardData.todaySales > 0 ? 
        `${dashboardData.targetAchievement.toFixed(0)}% of target` : 'No sales today'
    }}
    color="green"
    icon={<ShoppingCart />}
    loading={loading}
  />
  <StatsCard
    title="Today's Profit"
    value={<SensitiveValue value={dashboardData.todayProfit} />}
    subtitle={`${Number(dashboardData.profitMargin).toFixed(1)}% margin`}
    trend={{
      direction: dashboardData.todayProfit > 0 ? 'up' : 'down',
      value: dashboardData.todayProfit > 0 ? 'Profitable day' : 'No profit'
    }}
    color="blue"
    icon={<DollarSign />}
    loading={loading}
  />
  <StatsCard
    title="Average Transaction"
    value={<SensitiveValue value={dashboardData.averageTransaction} />}
    subtitle="Per sale"
    trend={{
      direction: dashboardData.averageTransaction > 50 ? 'up' : 'neutral',
      value: `${dashboardData.totalTransactions} total sales`
    }}
    color="purple"
    icon={<BarChart3 />}
    loading={loading}
  />
  <StatsCard
    title="Stock Status"
    value={dashboardData.lowStockItems}
    subtitle={`${outOfStockCount} out of stock`}
    trend={{
      direction: dashboardData.lowStockItems === 0 ? 'up' : 'down',
      value: dashboardData.lowStockItems === 0 ? 'All stocked' : 'Needs attention'
    }}
    color={dashboardData.lowStockItems === 0 ? "green" : "orange"}
    icon={<Package />}
    loading={loading}
  />
</div>
</div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Sales Trend Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <TrendingUp className="w-6 h-6 mr-2 text-blue-600" />
              Sales Performance
            </h2>
            <div className="flex items-center space-x-2">
              <div className="flex items-center">
                <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                <span className="text-sm text-gray-600">Sales</span>
              </div>
              <div className="flex items-center">
                <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                <span className="text-sm text-gray-600">Profit</span>
              </div>
            </div>
          </div>
          <SalesTrendChart />
        </div>

        {/* Inventory Status */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <Package className="w-6 h-6 mr-2 text-blue-600" />
              Inventory Overview
            </h2>
            <span className="text-sm text-gray-500">{products.length} items</span>
          </div>
          <InventoryStatus />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        {/* Recent Activity */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-xl font-bold text-gray-900 flex items-center">
              <Clock className="w-6 h-6 mr-2 text-blue-600" />
              Recent Activity
            </h2>
            <button
              onClick={() => window.location.href = '/insights'}
              className="text-sm text-blue-600 hover:text-blue-800 flex items-center"
            >
              View all
              <ArrowRight className="w-4 h-4 ml-1" />
            </button>
          </div>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {recentActivities.length > 0 ? (
              recentActivities.map(activity => (
                <ActivityItem key={activity.id} activity={activity} />
              ))
            ) : (
              <div className="text-center py-12">
                <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                <p className="text-gray-500 font-medium">No recent activity</p>
                <p className="text-sm text-gray-400 mt-1">Activities will appear here after sales</p>
              </div>
            )}
          </div>
        </div>

        {/* Quick Actions & Performance */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 mb-8">Quick Actions</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {QUICK_ACTIONS.map(action => (
                <button 
                  key={action.id}
                  onClick={() => handleQuickAction(action.id)}
                  className="group p-4 bg-white border border-gray-200 rounded-xl hover:border-blue-300 
                           hover:shadow-md transition-all duration-200 hover:scale-[1.02] 
                           text-left flex flex-col items-center text-center"
                >
                  <div className={`w-12 h-12 rounded-full bg-${action.color}-100 flex items-center 
                                justify-center mb-3 group-hover:bg-${action.color}-200 transition-colors`}>
                    <action.icon className={`w-6 h-6 text-${action.color}-600`} />
                  </div>
                  <span className={`font-semibold text-${action.color}-700 text-sm`}>
                    {action.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Performance Summary */}
          <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-lg">
            <h2 className="text-xl font-bold text-gray-900 mb-8">Performance Insights</h2>
            <PerformanceMetrics />
          </div>
        </div>
      </div>

      {/* System Status & Target */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-2xl p-6 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between">
          <div className="mb-4 md:mb-0">
            <h3 className="text-lg font-bold text-blue-900 mb-2">Daily Target Progress</h3>
            <div className="flex items-center space-x-4">
              <div className="flex-1">
                <div className="flex justify-between text-sm text-blue-700 mb-1">
                  <span>Progress: {dashboardData.targetAchievement.toFixed(1)}%</span>
                  <span>
                    {showSensitiveData 
                      ? `${formatCurrency(dashboardData.todaySales)} / ${formatCurrency(dailyTarget)}`
                      : '**** / ****'}
                  </span>
                </div>
                <div className="w-full bg-blue-100 rounded-full h-3">
                  <div
                    className={`h-3 rounded-full ${
                      dashboardData.targetAchievement >= 100 ? 'bg-green-500' :
                      dashboardData.targetAchievement >= 75 ? 'bg-yellow-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${Math.min(dashboardData.targetAchievement, 100)}%` }}
                  ></div>
                </div>
              </div>
            </div>
          </div>
          
          <div className="flex items-center space-x-6">
            <div className="text-center">
              <p className="text-sm text-blue-700">System Status</p>
              <div className="flex items-center mt-1">
                <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse mr-2"></div>
                <span className="font-medium text-green-700">Online</span>
              </div>
            </div>
            <div className="text-center">
              <p className="text-sm text-blue-700">Data Sources</p>
              <p className="font-medium text-blue-900 mt-1">
                {products.length} products • {dashboardData.totalTransactions} sales
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;