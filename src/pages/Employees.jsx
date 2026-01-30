import React, { useState, useEffect, useMemo } from 'react';
import EmployeeCard from '../components/common/EmployeeCard';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import StatsCard from '../components/ui/StatsCard';
import SearchBar from '../components/ui/SearchBar';
import { useIndexedDB } from '../hooks/useIndexedDB';
import { simulateSalaryPayment } from '../utils/simulations';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import { 
  Users, 
  CreditCard, 
  DollarSign, 
  Calendar, 
  Filter, 
  Download,
  Plus,
  Edit2,
  Trash2,
  Eye,
  History,
  Shield,
  TrendingUp,
  Clock,
  CheckCircle,
  AlertTriangle,
  Building,
  UserCheck,
  ArrowRight,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

const Employees = () => {
  // Admin simulation state
  const [isAdmin, setIsAdmin] = useState(false);
  const [showAdminLogin, setShowAdminLogin] = useState(false);
  const [adminCredentials, setAdminCredentials] = useState({ username: '', password: '' });

  // Data hooks with IndexedDB for persistent storage
  const { 
    data: employees, 
    loading: employeesLoading, 
    add: addEmployee, 
    update: updateEmployee, 
    remove: removeEmployee 
  } = useIndexedDB('employees', []);
  
  const { 
    data: payments, 
    loading: paymentsLoading, 
    add: addPayment, 
    update: updatePayment 
  } = useIndexedDB('payments', []);

  // UI States
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showPaymentDialog, setShowPaymentDialog] = useState(false);
  const [showPaymentHistory, setShowPaymentHistory] = useState(false);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);
  const [showBulkPaymentModal, setShowBulkPaymentModal] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState(null);
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentProgress, setPaymentProgress] = useState('');
  const [selectedEmployees, setSelectedEmployees] = useState(new Set());
  const [viewMode, setViewMode] = useState('grid');
  const [filterRole, setFilterRole] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedEmployee, setExpandedEmployee] = useState(null);
  const [paymentHistoryFilter, setPaymentHistoryFilter] = useState('all'); // 'all', 'salary', 'advance'
  const [sortBy, setSortBy] = useState('name'); // 'name', 'salary', 'hireDate'
  const [sortOrder, setSortOrder] = useState('asc');

  // Form States
  const [employeeForm, setEmployeeForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    role: 'cashier',
    monthlySalary: '',
    bankName: '',
    accountNumber: '',
    branchCode: '',
    employeeId: '',
    department: 'Sales',
    position: '',
    taxPin: '',
    idNumber: ''
  });

  const [advanceForm, setAdvanceForm] = useState({
    employeeId: '',
    amount: '',
    percentage: '40',
    reason: '',
    deductionPeriods: 1,
    scheduledDeduction: ''
  });

  // Check admin status on mount
  useEffect(() => {
    const adminStatus = localStorage.getItem('pos_is_admin') === 'true';
    setIsAdmin(adminStatus);
    
    if (!adminStatus) {
      setShowAdminLogin(true);
    }
  }, []);

  // Initialize demo data if no employees exist
  useEffect(() => {
    const initializeDemoData = async () => {
      if (employees.length === 0 && !employeesLoading && isAdmin) {
        const demoEmployees = [
          {
            id: '1',
            employeeId: 'EMP001',
            fullName: 'John Manager',
            email: 'john.manager@store.com',
            phone: '+254712345678',
            role: 'manager',
            monthlySalary: 45000,
            bankName: 'Equity Bank',
            accountNumber: '1234567890',
            branchCode: '011',
            department: 'Management',
            position: 'Store Manager',
            taxPin: 'A123456789X',
            idNumber: '12345678',
            isActive: true,
            hireDate: new Date('2023-01-15').toISOString(),
            createdAt: new Date().toISOString()
          },
          {
            id: '2',
            employeeId: 'EMP002',
            fullName: 'Sarah Cashier',
            email: 'sarah.cashier@store.com',
            phone: '+254723456789',
            role: 'cashier',
            monthlySalary: 25000,
            bankName: 'KCB Bank',
            accountNumber: '0987654321',
            branchCode: '022',
            department: 'Sales',
            position: 'Senior Cashier',
            taxPin: 'B987654321Y',
            idNumber: '87654321',
            isActive: true,
            hireDate: new Date('2023-03-20').toISOString(),
            createdAt: new Date().toISOString()
          },
          {
            id: '3',
            employeeId: 'EMP003',
            fullName: 'Michael Clerk',
            email: 'michael.clerk@store.com',
            phone: '+254734567890',
            role: 'cashier',
            monthlySalary: 22000,
            bankName: 'Cooperative Bank',
            accountNumber: '1122334455',
            branchCode: '033',
            department: 'Sales',
            position: 'Cashier',
            taxPin: 'C112233445Z',
            idNumber: '11223344',
            isActive: true,
            hireDate: new Date('2023-06-10').toISOString(),
            createdAt: new Date().toISOString()
          }
        ];
        
        for (const employee of demoEmployees) {
          await addEmployee(employee);
        }
        
        // Add some sample payments
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();
        
        const demoPayments = [
          {
            id: 'pay_1',
            employeeId: '2',
            employeeName: 'Sarah Cashier',
            paymentDate: new Date(currentYear, currentMonth - 1, 15).toISOString(),
            amount: 25000,
            type: 'salary',
            status: 'completed',
            transactionId: `TXN${Date.now()}001`,
            notes: 'Monthly salary payment',
            createdAt: new Date().toISOString()
          },
          {
            id: 'pay_2',
            employeeId: '1',
            employeeName: 'John Manager',
            paymentDate: new Date(currentYear, currentMonth - 1, 20).toISOString(),
            amount: 45000,
            type: 'salary',
            status: 'completed',
            transactionId: `TXN${Date.now()}002`,
            notes: 'Monthly salary payment',
            createdAt: new Date().toISOString()
          },
          {
            id: 'pay_3',
            employeeId: '2',
            employeeName: 'Sarah Cashier',
            paymentDate: new Date(currentYear, currentMonth, 5).toISOString(),
            amount: 10000,
            type: 'advance',
            status: 'completed',
            transactionId: `ADV${Date.now()}001`,
            notes: 'Salary advance for emergency',
            advanceBalance: 10000,
            createdAt: new Date().toISOString()
          }
        ];
        
        for (const payment of demoPayments) {
          await addPayment(payment);
        }
      }
    };

    if (isAdmin) {
      initializeDemoData();
    }
  }, [employees.length, employeesLoading, isAdmin, addEmployee, addPayment]);

  // Admin Login Handler
  const handleAdminLogin = () => {
    // Simple admin credentials check
    if (adminCredentials.username === 'admin' && adminCredentials.password === 'admin123') {
      setIsAdmin(true);
      localStorage.setItem('pos_is_admin', 'true');
      setShowAdminLogin(false);
      setAdminCredentials({ username: '', password: '' });
    } else {
      alert('Invalid admin credentials');
    }
  };

  const handleAdminLogout = () => {
    setIsAdmin(false);
    localStorage.removeItem('pos_is_admin');
    setShowAdminLogin(true);
  };

  // Calculate advanced metrics using useMemo for performance
  const metrics = useMemo(() => {
    const activeEmployees = employees.filter(emp => emp.isActive);
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    // Total monthly payroll
    const totalMonthlyPayroll = activeEmployees.reduce((sum, emp) => 
      sum + (parseFloat(emp.monthlySalary) || 0), 0
    );

    // Payments for current month
    const currentMonthPayments = payments.filter(pay => {
      const payDate = new Date(pay.paymentDate);
      return payDate.getMonth() === currentMonth && 
             payDate.getFullYear() === currentYear;
    });

    // Total paid this month
    const totalPaidThisMonth = currentMonthPayments.reduce((sum, pay) => 
      sum + (parseFloat(pay.amount) || 0), 0
    );

    // Advance payments this month
    const advancePayments = currentMonthPayments.filter(pay => pay.type === 'advance');
    const totalAdvances = advancePayments.reduce((sum, pay) => 
      sum + (parseFloat(pay.amount) || 0), 0
    );

    // Calculate remainder to be paid (salary - advances)
    const totalSalaryDue = totalMonthlyPayroll;
    const totalRemaining = totalSalaryDue - totalAdvances;

    // Employee payment summaries
    const employeePaymentSummary = employees.map(emp => {
      const empPayments = payments.filter(pay => pay.employeeId === emp.id);
      const empCurrentMonthPayments = empPayments.filter(pay => {
        const payDate = new Date(pay.paymentDate);
        return payDate.getMonth() === currentMonth && 
               payDate.getFullYear() === currentYear;
      });
      
      const totalPaid = empCurrentMonthPayments.reduce((sum, pay) => 
        sum + (parseFloat(pay.amount) || 0), 0
      );
      
      const advancePayments = empCurrentMonthPayments.filter(pay => pay.type === 'advance');
      const totalAdvances = advancePayments.reduce((sum, pay) => 
        sum + (parseFloat(pay.amount) || 0), 0
      );
      
      const remainingBalance = emp.monthlySalary - totalPaid;
      
      return {
        employeeId: emp.id,
        employeeName: emp.fullName,
        monthlySalary: emp.monthlySalary,
        totalPaid,
        totalAdvances,
        remainingBalance,
        isFullyPaid: remainingBalance <= 0,
        lastPayment: empCurrentMonthPayments.length > 0 
          ? new Date(Math.max(...empCurrentMonthPayments.map(p => new Date(p.paymentDate).getTime())))
          : null
      };
    });

    return {
      totalMonthlyPayroll,
      totalPaidThisMonth,
      totalAdvances,
      totalRemaining,
      activeEmployeesCount: activeEmployees.length,
      employeePaymentSummary,
      pendingPaymentsCount: employeePaymentSummary.filter(emp => emp.remainingBalance > 0).length
    };
  }, [employees, payments]);

  // Filter and sort employees
  const filteredEmployees = useMemo(() => {
    let filtered = employees.filter(emp => {
      const matchesRole = filterRole === 'all' || emp.role === filterRole;
      const matchesStatus = filterStatus === 'all' || 
        (filterStatus === 'active' && emp.isActive) || 
        (filterStatus === 'inactive' && !emp.isActive);
      const matchesSearch = !searchTerm || 
        emp.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
        emp.employeeId.toLowerCase().includes(searchTerm.toLowerCase());
      
      return matchesRole && matchesStatus && matchesSearch;
    });

    // Sort employees
    filtered.sort((a, b) => {
      let aVal, bVal;
      
      switch (sortBy) {
        case 'name':
          aVal = a.fullName.toLowerCase();
          bVal = b.fullName.toLowerCase();
          break;
        case 'salary':
          aVal = a.monthlySalary;
          bVal = b.monthlySalary;
          break;
        case 'hireDate':
          aVal = new Date(a.hireDate).getTime();
          bVal = new Date(b.hireDate).getTime();
          break;
        default:
          return 0;
      }
      
      return sortOrder === 'asc' 
        ? aVal > bVal ? 1 : -1
        : aVal < bVal ? 1 : -1;
    });

    return filtered;
  }, [employees, filterRole, filterStatus, searchTerm, sortBy, sortOrder]);

  // Reset forms
  const resetForm = () => {
    setEmployeeForm({
      fullName: '',
      email: '',
      phone: '',
      role: 'cashier',
      monthlySalary: '',
      bankName: '',
      accountNumber: '',
      branchCode: '',
      employeeId: '',
      department: 'Sales',
      position: '',
      taxPin: '',
      idNumber: ''
    });
    setEditingEmployee(null);
  };

  const resetAdvanceForm = () => {
    setAdvanceForm({
      employeeId: '',
      amount: '',
      percentage: '40',
      reason: '',
      deductionPeriods: 1,
      scheduledDeduction: ''
    });
  };

  // Employee handlers
  const handleEdit = (employee) => {
    setEditingEmployee(employee);
    setEmployeeForm({
      fullName: employee.fullName,
      email: employee.email,
      phone: employee.phone || '',
      role: employee.role,
      monthlySalary: employee.monthlySalary,
      bankName: employee.bankName || '',
      accountNumber: employee.accountNumber || '',
      branchCode: employee.branchCode || '',
      employeeId: employee.employeeId,
      department: employee.department || 'Sales',
      position: employee.position || '',
      taxPin: employee.taxPin || '',
      idNumber: employee.idNumber || ''
    });
    setShowAddModal(true);
  };

  const handleDelete = (employee) => {
    setEditingEmployee(employee);
    setShowDeleteDialog(true);
  };

  const confirmDelete = async () => {
    if (editingEmployee) {
      await removeEmployee(editingEmployee.id);
      setShowDeleteDialog(false);
      setEditingEmployee(null);
    }
  };

  const handlePay = (employee) => {
    setSelectedEmployees(new Set([employee.id]));
    setShowBulkPaymentModal(true);
  };

  const handleAdvance = (employee) => {
    setEditingEmployee(employee);
    const advanceAmount = (employee.monthlySalary * 0.4).toFixed(2);
    const scheduledDeduction = (advanceAmount / 2).toFixed(2);
    
    setAdvanceForm(prev => ({
      ...prev,
      employeeId: employee.id,
      amount: advanceAmount,
      scheduledDeduction
    }));
    setShowAdvanceModal(true);
  };

  const handlePayAll = () => {
    const activeEmployees = employees.filter(emp => emp.isActive);
    const unpaidEmployees = activeEmployees.filter(emp => {
      const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === emp.id);
      return employeeSummary && employeeSummary.remainingBalance > 0;
    });
    
    const allEmployeeIds = new Set(unpaidEmployees.map(emp => emp.id));
    setSelectedEmployees(allEmployeeIds);
    setShowBulkPaymentModal(true);
  };

  const handlePaySelected = () => {
    if (selectedEmployees.size === 0) {
      alert('Please select employees to pay');
      return;
    }
    setShowBulkPaymentModal(true);
  };

  // Payment processing
  const processPayment = async () => {
    setPaymentProcessing(true);
    
    const selectedEmployeesList = employees.filter(emp => 
      selectedEmployees.has(emp.id)
    );

    const result = await simulateSalaryPayment(selectedEmployeesList, (step) => {
      setPaymentProgress(step);
    });

    if (result.success) {
      for (const emp of selectedEmployeesList) {
        const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === emp.id);
        const amountToPay = employeeSummary ? employeeSummary.remainingBalance : emp.monthlySalary;
        
        if (amountToPay > 0) {
          await addPayment({
            id: `pay_${Date.now()}_${emp.id}_${Math.random().toString(36).substr(2, 9)}`,
            employeeId: emp.id,
            employeeName: emp.fullName,
            paymentDate: new Date().toISOString(),
            amount: amountToPay,
            type: 'salary',
            status: 'completed',
            transactionId: `TXN${Date.now()}${Math.random().toString(36).substr(2, 9)}`,
            notes: 'Monthly salary payment',
            createdAt: new Date().toISOString()
          });
        }
      }
      
      setShowBulkPaymentModal(false);
      setShowPaymentDialog(true);
      setSelectedEmployees(new Set());
    }

    setPaymentProcessing(false);
    setPaymentProgress('');
  };

  const processAdvance = async () => {
    if (!editingEmployee) return;

    const advanceAmount = parseFloat(advanceForm.amount);
    await addPayment({
      id: `adv_${Date.now()}_${editingEmployee.id}_${Math.random().toString(36).substr(2, 9)}`,
      employeeId: editingEmployee.id,
      employeeName: editingEmployee.fullName,
      paymentDate: new Date().toISOString(),
      amount: advanceAmount,
      type: 'advance',
      status: 'completed',
      transactionId: `ADV${Date.now()}${Math.random().toString(36).substr(2, 9)}`,
      notes: `Salary advance (${advanceForm.percentage}%) - ${advanceForm.reason || 'No reason provided'}`,
      advanceBalance: advanceAmount,
      deductionPeriods: advanceForm.deductionPeriods,
      scheduledDeduction: parseFloat(advanceForm.scheduledDeduction),
      createdAt: new Date().toISOString()
    });

    setShowAdvanceModal(false);
    resetAdvanceForm();
    
    alert(`Salary advance of ${formatCurrency(advanceAmount)} processed for ${editingEmployee.fullName}`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    const employeeData = {
      ...employeeForm,
      monthlySalary: parseFloat(employeeForm.monthlySalary),
      isActive: true,
      hireDate: editingEmployee ? editingEmployee.hireDate : new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    if (editingEmployee) {
      await updateEmployee(editingEmployee.id, employeeData);
    } else {
      await addEmployee({
        ...employeeData,
        id: Date.now().toString(),
        employeeId: employeeForm.employeeId || `EMP${Date.now().toString().slice(-6)}`,
        createdAt: new Date().toISOString()
      });
    }

    resetForm();
    setShowAddModal(false);
  };

  const handleInputChange = (field, value) => {
    setEmployeeForm(prev => ({ ...prev, [field]: value }));
  };

  const handleAdvanceInputChange = (field, value) => {
    const newForm = { ...advanceForm, [field]: value };
    
    if (field === 'percentage' && editingEmployee) {
      const amount = (editingEmployee.monthlySalary * (parseFloat(value) / 100)).toFixed(2);
      const scheduledDeduction = (amount / newForm.deductionPeriods).toFixed(2);
      newForm.amount = amount;
      newForm.scheduledDeduction = scheduledDeduction;
    } else if (field === 'deductionPeriods' && editingEmployee && newForm.amount) {
      const scheduledDeduction = (parseFloat(newForm.amount) / parseInt(value)).toFixed(2);
      newForm.scheduledDeduction = scheduledDeduction;
    }
    
    setAdvanceForm(newForm);
  };

  const toggleEmployeeSelection = (employeeId) => {
    const newSelected = new Set(selectedEmployees);
    if (newSelected.has(employeeId)) {
      newSelected.delete(employeeId);
    } else {
      newSelected.add(employeeId);
    }
    setSelectedEmployees(newSelected);
  };

  const selectAllEmployees = () => {
    const activeEmployees = employees.filter(emp => emp.isActive);
    if (selectedEmployees.size === activeEmployees.length) {
      setSelectedEmployees(new Set());
    } else {
      setSelectedEmployees(new Set(activeEmployees.map(emp => emp.id)));
    }
  };

  const generateEmployeeReport = () => {
    const reportData = employees.map(emp => {
      const empPayments = payments.filter(pay => pay.employeeId === emp.id);
      const totalPaid = empPayments.reduce((sum, pay) => sum + (parseFloat(pay.amount) || 0), 0);
      
      return {
        'Employee ID': emp.employeeId,
        'Name': emp.fullName,
        'Role': emp.role,
        'Department': emp.department,
        'Monthly Salary': emp.monthlySalary,
        'Total Paid': totalPaid,
        'Status': emp.isActive ? 'Active' : 'Inactive',
        'Hire Date': formatDate(emp.hireDate)
      };
    });

    const csvContent = [
      Object.keys(reportData[0]).join(','),
      ...reportData.map(row => Object.values(row).join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `employee-report-${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Admin Login Modal
  if (showAdminLogin) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-gray-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Shield className="w-8 h-8 text-blue-600" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Admin Access Required</h1>
            <p className="text-gray-600 mt-2">Please enter admin credentials to access employee management</p>
          </div>
          
          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <input
                type="text"
                value={adminCredentials.username}
                onChange={(e) => setAdminCredentials(prev => ({ ...prev, username: e.target.value }))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter username"
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <input
                type="password"
                value={adminCredentials.password}
                onChange={(e) => setAdminCredentials(prev => ({ ...prev, password: e.target.value }))}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter password"
              />
            </div>
            
            <div className="text-xs text-gray-500 text-center">
              <p>Demo Credentials: admin / admin123</p>
            </div>
            
            <button
              onClick={handleAdminLogin}
              className="w-full bg-blue-600 text-white py-3 rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Login as Admin
            </button>
          </div>
        </div>
      </div>
    );
  }

  const loading = employeesLoading || paymentsLoading;

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading employees and payments..." />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      {/* Header Section */}
      <div className="mb-8">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between mb-6">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 flex items-center">
                <Users className="w-8 h-8 mr-3 text-blue-600" />
                Employee Management
              </h1>
              <button
                onClick={handleAdminLogout}
                className="lg:hidden flex items-center text-sm text-red-600 hover:text-red-800"
              >
                <Shield className="w-4 h-4 mr-1" />
                Logout
              </button>
            </div>
            <p className="text-gray-600">Manage staff, process payroll, and track payments securely</p>
          </div>
          
          <div className="flex flex-wrap gap-2 mt-4 lg:mt-0">
            <button
              onClick={generateEmployeeReport}
              className="flex items-center px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <Download className="w-4 h-4 mr-2" />
              Export Report
            </button>
            <button
              onClick={() => setShowPaymentHistory(true)}
              className="flex items-center px-4 py-2 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors"
            >
              <History className="w-4 h-4 mr-2" />
              Payment History
            </button>
            <button
              onClick={handlePayAll}
              className="flex items-center px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <CreditCard className="w-4 h-4 mr-2" />
              Pay All Pending
            </button>
            <button
              onClick={() => setShowAddModal(true)}
              className="flex items-center px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-4 h-4 mr-2" />
              Add Employee
            </button>
            <button
              onClick={handleAdminLogout}
              className="hidden lg:flex items-center px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <Shield className="w-4 h-4 mr-2" />
              Admin Logout
            </button>
          </div>
        </div>

        {/* Payroll Overview Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <StatsCard
            title="Total Employees"
            value={employees.length}
            subtitle={`${metrics.activeEmployeesCount} active`}
            color="blue"
            icon={<Users className="w-5 h-5" />}
            trend="up"
          />
          <StatsCard
            title="Monthly Payroll"
            value={formatCurrency(metrics.totalMonthlyPayroll)}
            subtitle="Total salary budget"
            color="green"
            icon={<DollarSign className="w-5 h-5" />}
            trend="stable"
          />
          <StatsCard
            title="Paid This Month"
            value={formatCurrency(metrics.totalPaidThisMonth)}
            subtitle={`${formatCurrency(metrics.totalAdvances)} in advances`}
            color="purple"
            icon={<CreditCard className="w-5 h-5" />}
            trend="up"
          />
          <StatsCard
            title="Remaining Balance"
            value={formatCurrency(metrics.totalRemaining)}
            subtitle={`${metrics.pendingPaymentsCount} pending payments`}
            color={metrics.totalRemaining > 0 ? "orange" : "green"}
            icon={metrics.totalRemaining > 0 ? <Clock className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
            trend={metrics.totalRemaining > 0 ? "up" : "down"}
          />
        </div>
      </div>

      {/* Controls Bar */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <div className="flex-1 max-w-md">
              <SearchBar
                onSearch={setSearchTerm}
                placeholder="Search employees by name, ID, or email..."
                value={searchTerm}
                className="w-full"
              />
            </div>
            
            <div className="flex flex-wrap gap-2">
              <select
                value={filterRole}
                onChange={(e) => setFilterRole(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="all">All Roles</option>
                <option value="cashier">Cashier</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
              </select>

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="all">All Status</option>
                <option value="active">Active Only</option>
                <option value="inactive">Inactive Only</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
              >
                <option value="name">Sort by Name</option>
                <option value="salary">Sort by Salary</option>
                <option value="hireDate">Sort by Hire Date</option>
              </select>

              <button
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                {sortOrder === 'asc' ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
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
                Grid View
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`px-3 py-2 text-sm flex items-center ${
                  viewMode === 'list' 
                    ? 'bg-blue-600 text-white' 
                    : 'bg-white text-gray-700 hover:bg-gray-50'
                }`}
              >
                List View
              </button>
            </div>

            {/* Bulk Actions */}
            {selectedEmployees.size > 0 && (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-600">
                  {selectedEmployees.size} selected
                </span>
                <button
                  onClick={handlePaySelected}
                  className="px-4 py-2 bg-green-600 text-white text-sm rounded-lg hover:bg-green-700 flex items-center"
                >
                  <CreditCard className="w-4 h-4 mr-1" />
                  Pay Selected
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Payment Status Summary */}
      {metrics.employeePaymentSummary.length > 0 && (
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 mb-6">
          <h3 className="text-lg font-semibold text-blue-800 mb-4 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2" />
            Current Month Payment Status
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {metrics.employeePaymentSummary
              .filter(emp => emp.monthlySalary > 0)
              .map(emp => {
                const paymentPercentage = (emp.totalPaid / emp.monthlySalary) * 100;
                
                return (
                  <div key={emp.employeeId} className="bg-white rounded-lg border border-gray-200 p-4">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="font-medium text-gray-900">{emp.employeeName}</h4>
                        <p className="text-sm text-gray-500">Monthly: {formatCurrency(emp.monthlySalary)}</p>
                      </div>
                      <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                        emp.isFullyPaid 
                          ? 'bg-green-100 text-green-800'
                          : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {emp.isFullyPaid ? 'Paid' : 'Pending'}
                      </span>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Paid:</span>
                        <span className="font-medium text-green-600">{formatCurrency(emp.totalPaid)}</span>
                      </div>
                      {emp.totalAdvances > 0 && (
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-600">Advances:</span>
                          <span className="font-medium text-orange-600">{formatCurrency(emp.totalAdvances)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-600">Remaining:</span>
                        <span className="font-medium text-blue-600">{formatCurrency(emp.remainingBalance)}</span>
                      </div>
                      
                      <div className="pt-2">
                        <div className="flex justify-between text-xs text-gray-500 mb-1">
                          <span>Payment Progress</span>
                          <span>{paymentPercentage.toFixed(0)}%</span>
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className={`h-2 rounded-full ${
                              paymentPercentage >= 100 ? 'bg-green-500' : 'bg-blue-500'
                            }`}
                            style={{ width: `${Math.min(paymentPercentage, 100)}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Employees Grid/List */}
      {filteredEmployees.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
          <div className="max-w-md mx-auto">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No employees found</h3>
            <p className="text-gray-500 mb-6">
              {searchTerm || filterRole !== 'all' || filterStatus !== 'all'
                ? 'Try adjusting your search or filters' 
                : 'Get started by adding your first employee'
              }
            </p>
            {!searchTerm && filterRole === 'all' && filterStatus === 'all' && (
              <button
                onClick={() => setShowAddModal(true)}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center mx-auto"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Your First Employee
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredEmployees.map(employee => {
            const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === employee.id);
            
            return (
              <div key={employee.id} className="relative group">
                <input
                  type="checkbox"
                  checked={selectedEmployees.has(employee.id)}
                  onChange={() => toggleEmployeeSelection(employee.id)}
                  className="absolute top-4 left-4 z-10 w-5 h-5 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  disabled={!employee.isActive}
                />
                <EmployeeCard
                  employee={employee}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                  onPay={handlePay}
                  onAdvance={handleAdvance}
                  showActions={true}
                  paymentSummary={employeeSummary}
                />
              </div>
            );
          })}
        </div>
      ) : (
        // List View
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <div className="grid grid-cols-12 gap-4 p-4 border-b border-gray-200 bg-gray-50 font-medium text-gray-700 text-sm">
            <div className="col-span-1">
              <input
                type="checkbox"
                checked={selectedEmployees.size === employees.filter(emp => emp.isActive).length && employees.filter(emp => emp.isActive).length > 0}
                onChange={selectAllEmployees}
                className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
            </div>
            <div className="col-span-3">Employee</div>
            <div className="col-span-2">Role/Department</div>
            <div className="col-span-2">Payment Status</div>
            <div className="col-span-2 text-right">Salary</div>
            <div className="col-span-2 text-right">Actions</div>
          </div>
          <div className="divide-y divide-gray-200">
            {filteredEmployees.map(employee => {
              const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === employee.id);
              
              return (
                <div key={employee.id} className="group">
                  <div className="grid grid-cols-12 gap-4 p-4 items-center hover:bg-gray-50 text-sm cursor-pointer"
                    onClick={() => setExpandedEmployee(expandedEmployee === employee.id ? null : employee.id)}>
                    <div className="col-span-1">
                      <input
                        type="checkbox"
                        checked={selectedEmployees.has(employee.id)}
                        onChange={(e) => {
                          e.stopPropagation();
                          toggleEmployeeSelection(employee.id);
                        }}
                        className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        disabled={!employee.isActive}
                      />
                    </div>
                    <div className="col-span-3">
                      <div className="font-medium text-gray-900">{employee.fullName}</div>
                      <div className="text-gray-500 text-xs">{employee.employeeId}</div>
                    </div>
                    <div className="col-span-2">
                      <div className="font-medium capitalize">{employee.role}</div>
                      <div className="text-gray-500 text-xs">{employee.department}</div>
                    </div>
                    <div className="col-span-2">
                      {employeeSummary ? (
                        <div className="flex items-center">
                          <div className={`w-2 h-2 rounded-full mr-2 ${
                            employeeSummary.isFullyPaid ? 'bg-green-500' : 'bg-yellow-500'
                          }`}></div>
                          <span className={`text-xs font-medium ${
                            employeeSummary.isFullyPaid ? 'text-green-700' : 'text-yellow-700'
                          }`}>
                            {employeeSummary.isFullyPaid ? 'Paid' : `${formatCurrency(employeeSummary.remainingBalance)} due`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-500">No payments</span>
                      )}
                    </div>
                    <div className="col-span-2 text-right">
                      <div className="font-semibold text-green-600">{formatCurrency(employee.monthlySalary)}</div>
                      <div className="text-gray-500 text-xs">Monthly</div>
                    </div>
                    <div className="col-span-2 text-right">
                      <div className="flex space-x-2 justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePay(employee);
                          }}
                          disabled={!employee.isActive || (employeeSummary && employeeSummary.isFullyPaid)}
                          className="text-green-600 hover:text-green-800 p-1 hover:bg-green-50 rounded disabled:text-gray-400"
                          title="Pay Salary"
                        >
                          <CreditCard className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAdvance(employee);
                          }}
                          disabled={!employee.isActive}
                          className="text-yellow-600 hover:text-yellow-800 p-1 hover:bg-yellow-50 rounded disabled:text-gray-400"
                          title="Process Advance"
                        >
                          <DollarSign className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleEdit(employee);
                          }}
                          className="text-blue-600 hover:text-blue-800 p-1 hover:bg-blue-50 rounded"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(employee);
                          }}
                          className="text-red-600 hover:text-red-800 p-1 hover:bg-red-50 rounded"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  
                  {/* Expanded View */}
                  {expandedEmployee === employee.id && employeeSummary && (
                    <div className="bg-blue-50 border-t border-blue-200 p-4">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div className="bg-white p-3 rounded-lg border">
                          <h4 className="font-medium text-gray-800 mb-2 text-sm">Payment Summary</h4>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Total Paid:</span>
                              <span className="font-medium text-green-600">{formatCurrency(employeeSummary.totalPaid)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Advances:</span>
                              <span className="font-medium text-orange-600">{formatCurrency(employeeSummary.totalAdvances)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Remaining:</span>
                              <span className="font-medium text-blue-600">{formatCurrency(employeeSummary.remainingBalance)}</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-white p-3 rounded-lg border">
                          <h4 className="font-medium text-gray-800 mb-2 text-sm">Recent Payments</h4>
                          <div className="space-y-1 text-sm max-h-24 overflow-y-auto">
                            {payments
                              .filter(p => p.employeeId === employee.id)
                              .slice(0, 3)
                              .map(payment => (
                                <div key={payment.id} className="flex justify-between items-center py-1">
                                  <div>
                                    <span className="capitalize">{payment.type}</span>
                                    <div className="text-xs text-gray-500">{formatDate(payment.paymentDate)}</div>
                                  </div>
                                  <span className={`font-medium ${
                                    payment.type === 'advance' ? 'text-orange-600' : 'text-green-600'
                                  }`}>
                                    {formatCurrency(payment.amount)}
                                  </span>
                                </div>
                              ))}
                            {payments.filter(p => p.employeeId === employee.id).length === 0 && (
                              <div className="text-gray-500 text-sm">No payment history</div>
                            )}
                          </div>
                        </div>
                        
                        <div className="bg-white p-3 rounded-lg border">
                          <h4 className="font-medium text-gray-800 mb-2 text-sm">Bank Details</h4>
                          <div className="space-y-1 text-sm">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Bank:</span>
                              <span>{employee.bankName || 'Not set'}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Account:</span>
                              <span className="font-mono">{employee.accountNumber || 'Not set'}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Add/Edit Employee Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title={
          <div className="flex items-center">
            {editingEmployee ? (
              <>
                <Edit2 className="w-5 h-5 mr-2" />
                Edit Employee
              </>
            ) : (
              <>
                <Plus className="w-5 h-5 mr-2" />
                Add New Employee
              </>
            )}
          </div>
        }
        size="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Personal Information */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-medium text-gray-900 mb-4 pb-2 border-b border-gray-200 flex items-center">
                <UserCheck className="w-5 h-5 mr-2" />
                Personal Information
              </h3>
            </div>
            
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Name *
              </label>
              <input
                type="text"
                value={employeeForm.fullName}
                onChange={(e) => handleInputChange('fullName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Enter full name"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Employee ID
              </label>
              <input
                type="text"
                value={employeeForm.employeeId}
                onChange={(e) => handleInputChange('employeeId', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Auto-generated if empty"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Email *
              </label>
              <input
                type="email"
                value={employeeForm.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="email@company.com"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Phone
              </label>
              <input
                type="tel"
                value={employeeForm.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="+254 XXX XXX XXX"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                ID Number
              </label>
              <input
                type="text"
                value={employeeForm.idNumber}
                onChange={(e) => handleInputChange('idNumber', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="National ID"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Tax PIN
              </label>
              <input
                type="text"
                value={employeeForm.taxPin}
                onChange={(e) => handleInputChange('taxPin', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Tax personal identification number"
              />
            </div>

            {/* Employment Details */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-medium text-gray-900 mb-4 pb-2 border-b border-gray-200 flex items-center">
                <Building className="w-5 h-5 mr-2" />
                Employment Details
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Role *
              </label>
              <select
                value={employeeForm.role}
                onChange={(e) => handleInputChange('role', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="cashier">Cashier</option>
                <option value="manager">Manager</option>
                <option value="admin">Admin</option>
                <option value="supervisor">Supervisor</option>
                <option value="cleaner">Cleaner</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Department *
              </label>
              <select
                value={employeeForm.department}
                onChange={(e) => handleInputChange('department', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Sales">Sales</option>
                <option value="Management">Management</option>
                <option value="Finance">Finance</option>
                <option value="Operations">Operations</option>
                <option value="Support">Support</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Position
              </label>
              <input
                type="text"
                value={employeeForm.position}
                onChange={(e) => handleInputChange('position', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., Senior Cashier, Store Manager"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Monthly Salary *
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={employeeForm.monthlySalary}
                  onChange={(e) => handleInputChange('monthlySalary', e.target.value)}
                  className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="0.00"
                  required
                />
              </div>
            </div>

            {/* Bank Information */}
            <div className="md:col-span-2">
              <h3 className="text-lg font-medium text-gray-900 mb-4 pb-2 border-b border-gray-200 flex items-center">
                <CreditCard className="w-5 h-5 mr-2" />
                Bank Information
              </h3>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Bank Name
              </label>
              <input
                type="text"
                value={employeeForm.bankName}
                onChange={(e) => handleInputChange('bankName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Bank name"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Account Number
              </label>
              <input
                type="text"
                value={employeeForm.accountNumber}
                onChange={(e) => handleInputChange('accountNumber', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Account number"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Branch Code
              </label>
              <input
                type="text"
                value={employeeForm.branchCode}
                onChange={(e) => handleInputChange('branchCode', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="Branch code"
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
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2 text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
            >
              {editingEmployee ? 'Update Employee' : 'Add Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Salary Advance Modal */}
      <Modal
        isOpen={showAdvanceModal}
        onClose={() => {
          setShowAdvanceModal(false);
          resetAdvanceForm();
        }}
        title={
          <div className="flex items-center">
            <DollarSign className="w-5 h-5 mr-2" />
            Process Salary Advance
          </div>
        }
        size="md"
      >
        <div className="space-y-6">
          {editingEmployee && (
            <>
              <div className="bg-gradient-to-r from-yellow-50 to-orange-50 border border-yellow-200 rounded-lg p-4">
                <h4 className="font-medium text-yellow-800 mb-2 flex items-center">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Employee Details
                </h4>
                <p className="text-yellow-700 font-medium">{editingEmployee.fullName}</p>
                <p className="text-yellow-600 text-sm">Monthly Salary: {formatCurrency(editingEmployee.monthlySalary)}</p>
                <div className="mt-2 text-xs text-yellow-700 bg-yellow-100 p-2 rounded">
                  Note: Advances will be deducted from future salary payments
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Advance Percentage
                  </label>
                  <select
                    value={advanceForm.percentage}
                    onChange={(e) => handleAdvanceInputChange('percentage', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="40">40%</option>
                    <option value="50">50%</option>
                    <option value="60">60%</option>
                    <option value="70">70%</option>
                    <option value="80">80%</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Deduction Periods
                  </label>
                  <select
                    value={advanceForm.deductionPeriods}
                    onChange={(e) => handleAdvanceInputChange('deductionPeriods', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="1">1 Month</option>
                    <option value="2">2 Months</option>
                    <option value="3">3 Months</option>
                    <option value="4">4 Months</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Advance Amount
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={editingEmployee.monthlySalary * 0.8}
                    value={advanceForm.amount}
                    onChange={(e) => handleAdvanceInputChange('amount', e.target.value)}
                    className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="0.00"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Maximum allowed: {formatCurrency(editingEmployee.monthlySalary * 0.8)} (80% of salary)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Monthly Deduction
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-500">$</span>
                  <input
                    type="text"
                    value={advanceForm.scheduledDeduction}
                    readOnly
                    className="w-full pl-8 pr-3 py-2 border border-gray-300 rounded-lg bg-gray-50"
                  />
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Will be deducted over {advanceForm.deductionPeriods} month(s)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Reason (Optional)
                </label>
                <textarea
                  value={advanceForm.reason}
                  onChange={(e) => handleAdvanceInputChange('reason', e.target.value)}
                  rows="3"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Reason for salary advance"
                />
              </div>

              <div className="flex justify-end space-x-3 pt-4">
                <button
                  onClick={() => {
                    setShowAdvanceModal(false);
                    resetAdvanceForm();
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={processAdvance}
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-700 hover:to-orange-700 rounded-lg transition-colors flex items-center"
                >
                  <DollarSign className="w-4 h-4 mr-2" />
                  Process Advance
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Payment History Modal */}
      <Modal
        isOpen={showPaymentHistory}
        onClose={() => setShowPaymentHistory(false)}
        title={
          <div className="flex items-center">
            <History className="w-5 h-5 mr-2" />
            Payment History
          </div>
        }
        size="xl"
      >
        <div className="space-y-6">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div className="flex space-x-2">
              <button
                onClick={() => setPaymentHistoryFilter('all')}
                className={`px-3 py-1 text-sm rounded-full ${
                  paymentHistoryFilter === 'all'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                All Payments
              </button>
              <button
                onClick={() => setPaymentHistoryFilter('salary')}
                className={`px-3 py-1 text-sm rounded-full ${
                  paymentHistoryFilter === 'salary'
                    ? 'bg-green-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Salary
              </button>
              <button
                onClick={() => setPaymentHistoryFilter('advance')}
                className={`px-3 py-1 text-sm rounded-full ${
                  paymentHistoryFilter === 'advance'
                    ? 'bg-yellow-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                }`}
              >
                Advances
              </button>
            </div>
            
            <div className="text-sm text-gray-600">
              Total Payments: {formatCurrency(payments.reduce((sum, p) => sum + p.amount, 0))}
            </div>
          </div>

          {/* Payment History Table */}
          <div className="bg-gray-50 rounded-lg overflow-hidden border border-gray-200">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-100">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Employee
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Date
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Type
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Amount
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Status
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                      Transaction ID
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {payments
                    .filter(payment => 
                      paymentHistoryFilter === 'all' || 
                      payment.type === paymentHistoryFilter
                    )
                    .sort((a, b) => new Date(b.paymentDate) - new Date(a.paymentDate))
                    .map(payment => (
                      <tr key={payment.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="font-medium text-gray-900">{payment.employeeName}</div>
                          <div className="text-sm text-gray-500">
                            {employees.find(e => e.id === payment.employeeId)?.employeeId || 'N/A'}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDateTime(payment.paymentDate)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                            payment.type === 'salary' 
                              ? 'bg-green-100 text-green-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            {payment.type === 'salary' ? 'Salary' : 'Advance'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className={`font-semibold ${
                            payment.type === 'salary' ? 'text-green-600' : 'text-yellow-600'
                          }`}>
                            {formatCurrency(payment.amount)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                            {payment.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 font-mono">
                          {payment.transactionId}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-green-700">Total Salary Paid</p>
                  <p className="text-2xl font-bold text-green-800">
                    {formatCurrency(
                      payments
                        .filter(p => p.type === 'salary')
                        .reduce((sum, p) => sum + p.amount, 0)
                    )}
                  </p>
                </div>
                <CreditCard className="w-8 h-8 text-green-600" />
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-yellow-50 to-amber-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-yellow-700">Total Advances</p>
                  <p className="text-2xl font-bold text-yellow-800">
                    {formatCurrency(
                      payments
                        .filter(p => p.type === 'advance')
                        .reduce((sum, p) => sum + p.amount, 0)
                    )}
                  </p>
                </div>
                <DollarSign className="w-8 h-8 text-yellow-600" />
              </div>
            </div>
            
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-blue-700">Total Payments</p>
                  <p className="text-2xl font-bold text-blue-800">
                    {formatCurrency(
                      payments.reduce((sum, p) => sum + p.amount, 0)
                    )}
                  </p>
                </div>
                <History className="w-8 h-8 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              onClick={() => setShowPaymentHistory(false)}
              className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

      {/* Bulk Payment Modal */}
      <Modal
        isOpen={showBulkPaymentModal}
        onClose={() => !paymentProcessing && setShowBulkPaymentModal(false)}
        title={
          <div className="flex items-center">
            <CreditCard className="w-5 h-5 mr-2" />
            Process Salary Payments
          </div>
        }
        size="lg"
      >
        <div className="space-y-6">
          {paymentProcessing ? (
            <div className="text-center py-8">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-blue-100 rounded-full mb-4">
                <CreditCard className="w-8 h-8 text-blue-600 animate-pulse" />
              </div>
              <LoadingSpinner text={paymentProgress} />
              <p className="text-sm text-gray-600 mt-4">
                Processing payments for {selectedEmployees.size} employees...
              </p>
            </div>
          ) : (
            <>
              <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-lg p-4">
                <p className="text-sm text-green-700">
                  You are about to process salary payments for <strong>{selectedEmployees.size}</strong> employees.
                  This will calculate and pay the remaining balances for each employee.
                </p>
              </div>

              <div className="bg-white rounded-lg border border-gray-200">
                <div className="p-4 border-b border-gray-200">
                  <h3 className="font-medium text-gray-800">Selected Employees:</h3>
                </div>
                <div className="max-h-64 overflow-y-auto">
                  {employees
                    .filter(emp => selectedEmployees.has(emp.id))
                    .map(emp => {
                      const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === emp.id);
                      const amountToPay = employeeSummary ? employeeSummary.remainingBalance : emp.monthlySalary;
                      
                      return (
                        <div key={emp.id} className="flex justify-between items-center p-4 border-b border-gray-100 hover:bg-gray-50">
                          <div>
                            <div className="font-medium text-gray-900">{emp.fullName}</div>
                            <div className="text-sm text-gray-500">{emp.role}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-sm text-gray-500">Remaining:</div>
                            <div className={`font-semibold ${
                              amountToPay > 0 ? 'text-green-600' : 'text-gray-400'
                            }`}>
                              {formatCurrency(amountToPay > 0 ? amountToPay : 0)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
                <div className="p-4 border-t border-gray-200 bg-gray-50">
                  <div className="flex justify-between font-semibold">
                    <span>Total to Pay:</span>
                    <span className="text-green-600">
                      {formatCurrency(
                        employees
                          .filter(emp => selectedEmployees.has(emp.id))
                          .reduce((sum, emp) => {
                            const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === emp.id);
                            const amountToPay = employeeSummary ? employeeSummary.remainingBalance : emp.monthlySalary;
                            return sum + (amountToPay > 0 ? amountToPay : 0);
                          }, 0)
                      )}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex justify-end space-x-3">
                <button
                  onClick={() => setShowBulkPaymentModal(false)}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={processPayment}
                  className="px-4 py-2 text-sm font-medium text-white bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 rounded-lg transition-colors flex items-center"
                >
                  <CreditCard className="w-4 h-4 mr-2" />
                  Process {selectedEmployees.size} Payments
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Payment Success Modal */}
      <Modal
        isOpen={showPaymentDialog}
        onClose={() => setShowPaymentDialog(false)}
        title={
          <div className="flex items-center text-green-600">
            <CheckCircle className="w-5 h-5 mr-2" />
            Payments Processed Successfully
          </div>
        }
        size="md"
      >
        <div className="text-center py-6">
          <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-8 h-8 text-green-600" />
          </div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Payments Completed</h3>
          <p className="text-gray-600 mb-6">
            All selected employee payments have been processed successfully.
          </p>
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Employees Paid:</span>
                <span className="font-medium">{selectedEmployees.size}</span>
              </div>
              <div className="flex justify-between text-sm mt-2">
                <span className="text-gray-600">Total Amount:</span>
                <span className="font-medium text-green-600">
                  {formatCurrency(
                    employees
                      .filter(emp => selectedEmployees.has(emp.id))
                      .reduce((sum, emp) => {
                        const employeeSummary = metrics.employeePaymentSummary.find(e => e.employeeId === emp.id);
                        const amountToPay = employeeSummary ? employeeSummary.remainingBalance : emp.monthlySalary;
                        return sum + (amountToPay > 0 ? amountToPay : 0);
                      }, 0)
                  )}
                </span>
              </div>
            </div>
            <button
              onClick={() => setShowPaymentDialog(false)}
              className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => {
          setShowDeleteDialog(false);
          setEditingEmployee(null);
        }}
        onConfirm={confirmDelete}
        title={
          <div className="flex items-center text-red-600">
            <AlertTriangle className="w-5 h-5 mr-2" />
            Delete Employee
          </div>
        }
        message={
          <div className="space-y-3">
            <p>Are you sure you want to delete <strong>"{editingEmployee?.fullName}"</strong>?</p>
            <p className="text-sm text-gray-600">
              This action cannot be undone. All payment history and data associated with this employee will be permanently deleted.
            </p>
            {editingEmployee?.isActive && (
              <div className="bg-red-50 border border-red-200 rounded p-3">
                <p className="text-sm text-red-800 font-medium">
                  ⚠️ Warning: This employee is currently active. Deleting them will remove all associated payroll records.
                </p>
              </div>
            )}
          </div>
        }
        confirmText="Delete Employee"
        cancelText="Keep Employee"
        type="danger"
      />
    </div>
  );
};

export default Employees;