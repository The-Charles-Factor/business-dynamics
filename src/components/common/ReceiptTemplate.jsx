import React from "react";
import { formatCurrency, formatDate } from "../../utils/formatters";

const ReceiptTemplate = ({ sale, storeSettings }) => {
  if (!sale) return null;

  // Debug log to see what data is coming in
  console.log("Receipt Data:", sale);
  console.log("Items:", sale.items);

  // Safely get items array
  const items = Array.isArray(sale.items) ? sale.items : [];
  
  // Process items to ensure proper numeric values
  const processedItems = items.map(item => ({
    name: item.name || item.productName || "Unknown Item",
    price: Number(item.price || item.unitPrice || 0),
    quantity: Number(item.quantity || item.qty || 1)
  }));

  // Debug processed items
  console.log("Processed Items:", processedItems);

  // Calculate totals if not provided
  const calculateSubtotal = () => {
    return processedItems.reduce((sum, item) => {
      return sum + (item.price * item.quantity);
    }, 0);
  };

  const totals = sale.totals || {};
  const subtotal = Number(totals.subtotal || calculateSubtotal());
  const taxRate = Number(storeSettings?.taxRate || 0);
  const taxAmount = Number(totals.taxAmount || subtotal * taxRate);
  const discountAmount = Number(totals.discountAmount || 0);
  const totalAmount = Number(
    totals.totalAmount || subtotal + taxAmount - discountAmount
  );

  const paymentMethod = sale.paymentMethod || "unknown";
  const cashAmount = Number(sale.cashAmount || 0);
  const changeAmount = Math.max(0, cashAmount - totalAmount);

  return (
    <div className="bg-white p-6 max-w-md mx-auto font-mono text-sm">
      {/* Store Header */}
      <div className="text-center mb-4">
        <h1 className="text-xl font-bold">{storeSettings?.name}</h1>
        <p className="text-gray-600">POS System Demo</p>
        <p className="text-gray-600">{formatDate(new Date())}</p>
      </div>

      {/* Transaction Info */}
      <div className="border-b border-gray-300 pb-2 mb-2">
        <div className="flex justify-between">
          <span>Receipt #:</span>
          <span>{sale.id || sale.receiptNumber || "—"}</span>
        </div>
        <div className="flex justify-between">
          <span>Cashier:</span>
          <span>{sale.cashierName || sale.cashier || "Demo Cashier"}</span>
        </div>
      </div>

      {/* Items List */}
      <div className="border-b border-gray-300 pb-2 mb-2">
        <div className="grid grid-cols-12 gap-1 mb-1 font-semibold">
          <div className="col-span-6">Item</div>
          <div className="col-span-2 text-right">Qty</div>
          <div className="col-span-4 text-right">Total</div>
        </div>

        {processedItems.map((item, index) => {
          const itemTotal = item.price * item.quantity;
          console.log(`Item ${index}:`, item.name, item.price, item.quantity, itemTotal);
          
          return (
            <div key={index} className="grid grid-cols-12 gap-1 mb-1">
              <div className="col-span-6">{item.name}</div>
              <div className="col-span-2 text-right">{item.quantity}</div>
              <div className="col-span-4 text-right">
                {formatCurrency(itemTotal)}
              </div>
            </div>
          );
        })}
      </div>

      {/* Totals */}
      <div className="border-b border-gray-300 pb-2 mb-2">
        <div className="flex justify-between">
          <span>Subtotal:</span>
          <span>{formatCurrency(subtotal)}</span>
        </div>

        <div className="flex justify-between">
          <span>Tax ({Math.round(taxRate * 100)}%):</span>
          <span>{formatCurrency(taxAmount)}</span>
        </div>

        {discountAmount > 0 && (
          <div className="flex justify-between">
            <span>Discount:</span>
            <span>-{formatCurrency(discountAmount)}</span>
          </div>
        )}

        <div className="flex justify-between font-bold">
          <span>TOTAL:</span>
          <span>{formatCurrency(totalAmount)}</span>
        </div>
      </div>

      {/* Payment Info */}
      <div className="border-b border-gray-300 pb-2 mb-2">
        <div className="flex justify-between">
          <span>Payment Method:</span>
          <span className="capitalize">{paymentMethod}</span>
        </div>

        {paymentMethod === "cash" && cashAmount > 0 && (
          <>
            <div className="flex justify-between">
              <span>Cash Received:</span>
              <span>{formatCurrency(cashAmount)}</span>
            </div>
            <div className="flex justify-between">
              <span>Change:</span>
              <span>{formatCurrency(changeAmount)}</span>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="text-center mt-4">
        <p className="text-gray-600">Thank you for your business!</p>
        <p className="text-gray-500 text-xs mt-2">
          This is a demo receipt from POS System
        </p>
      </div>
    </div>
  );
};

export default ReceiptTemplate;