'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var invoice = require('../lib/invoice');
var pricing = require('../lib/pricing');

function billedOrder(items, coupon) {
  var totals = pricing.computeTotals(items, coupon);
  return {
    id: 42,
    date: '2026-11-29',
    status: 'completed',
    customer: 'Test Customer',
    paymentMode: 'cash',
    coupon: coupon || '',
    items: items,
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    total: totals.total,
    billedCgst: totals.cgst,
    billedSgst: totals.sgst
  };
}

test('Order #1002 invoice matches the SAVE10 billed total and HSN GST', function () {
  var order = billedOrder([
    { id: 1, name: 'Rice', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1 },
    { id: 4, name: 'Sunflower oil', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2 }
  ], 'SAVE10');
  order.id = 1002;

  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    rowRates: figures.rows.map(function (row) { return row.gstPercent; }),
    rowTaxes: figures.rows.map(function (row) { return row.lineTax; }),
    rowDiscounts: figures.rows.map(function (row) { return row.discount; }),
    rowTaxableValues: figures.rows.map(function (row) { return row.taxable; })
  }, {
    subtotal: order.subtotal,
    discount: order.discount,
    tax: order.tax,
    cgst: order.billedCgst,
    sgst: order.billedSgst,
    total: order.total,
    rowRates: [5, 5],
    rowTaxes: [28.8, 17.1],
    rowDiscounts: [64, 38],
    rowTaxableValues: [576, 342]
  });
});

test('Order #1004 invoice preserves the SAVE10 maximum discount cap', function () {
  var order = billedOrder([
    { id: 5, name: 'Groundnut oil', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2 }
  ], 'SAVE10');
  order.id = 1004;

  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(order.subtotal, 2240);
  assert.equal(order.discount, 150);
  assert.equal(order.tax, 104.5);
  assert.equal(order.total, 2194.5);
  assert.equal(figures.discount, 150);
  assert.equal(figures.tax, 104.5);
  assert.equal(figures.total, 2194.5);
});

test('Order #1001 invoice uses each non-coupon line HSN GST rate', function () {
  var order = billedOrder([
    { id: 8, name: 'Assam CTC tea', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2 },
    { id: 2, name: 'Toor dal', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2 }
  ], '');
  order.id = 1001;

  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.tax, 66.9);
  assert.equal(figures.total, 676.9);
  assert.deepEqual(figures.rows.map(function (row) { return row.gstPercent; }), [18, 5]);
  assert.deepEqual(figures.rows.map(function (row) { return row.lineTax; }), [50.4, 16.5]);
});

test('non-coupon 12% HSN lines are not taxed at the 18% fallback', function () {
  var order = billedOrder([
    { id: 6, name: 'A2 ghee', sku: 'DRY-001', hsn: '0405', price: 450, qty: 1 }
  ], '');

  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.rows[0].gstPercent, 12);
  assert.equal(figures.tax, 54);
  assert.equal(figures.total, 504);
});

test('invoice calculation stays independent for GST reconciliation', function () {
  var order = billedOrder([
    { id: 7, name: 'Rice', sku: 'RICE', hsn: '1006', price: 800, qty: 1 },
    { id: 8, name: 'Tea', sku: 'TEA', hsn: '0902', price: 200, qty: 1 }
  ], 'SAVE10');
  var checkoutCompute = pricing.computeTotals;

  try {
    pricing.computeTotals = function () {
      throw new Error('invoice should calculate independently');
    };
    var figures = invoice.computeInvoiceFigures(order);
    assert.equal(figures.tax, order.tax);
    assert.equal(figures.total, order.total);
  } finally {
    pricing.computeTotals = checkoutCompute;
  }
});

test('invoice uses the same maximum coupon discount as checkout pricing', function () {
  var order = billedOrder([
    { id: 3, name: 'Bulk tea', sku: 'BTEA', hsn: '0902', price: 10000, qty: 1 }
  ], 'WHOLESALE15');

  var figures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    billedDiscount: order.discount,
    billedTotal: order.total,
    invoiceDiscount: figures.discount,
    invoiceTax: figures.tax,
    invoiceTotal: figures.total
  }, { billedDiscount: 400, billedTotal: 11328, invoiceDiscount: 400, invoiceTax: 1728, invoiceTotal: 11328 });
});

test('invoice preserves a saved discount when its coupon is now disabled', function () {
  var order = {
    id: 43,
    coupon: 'DIWALI20',
    items: [
      { id: 4, name: 'Staples', sku: 'STAPLES', hsn: '1006', price: 5000, qty: 1 }
    ],
    subtotal: 5000,
    discount: 250,
    tax: 237.5,
    total: 4987.5
  };

  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(figures.discount, order.discount);
  assert.equal(figures.tax, order.tax);
  assert.equal(figures.cgst, 118.75);
  assert.equal(figures.sgst, 118.75);
  assert.equal(figures.total, order.total);
});

test('invoice allocates discount rounding remainder so line discounts sum to the cart discount', function () {
  var order = billedOrder([
    { id: 9, name: 'Small item A', hsn: '1006', price: 1.11, qty: 1 },
    { id: 10, name: 'Small item B', hsn: '1006', price: 1.11, qty: 1 }
  ], 'WELCOME');

  var figures = invoice.computeInvoiceFigures(order);
  var allocatedDiscount = figures.rows.reduce(function (sum, row) {
    return sum + row.discount;
  }, 0);

  assert.equal(order.discount, 0.11);
  assert.deepEqual(figures.rows.map(function (row) { return row.discount; }), [0.06, 0.05]);
  assert.deepEqual(figures.rows.map(function (row) { return row.taxable; }), [1.05, 1.06]);
  assert.equal(allocatedDiscount, order.discount);
  assert.equal(figures.tax, order.tax);
  assert.equal(figures.total, order.total);
});

test('invoice and checkout keep rounded line tax totals aligned with an apportioned coupon', function () {
  var items = [];
  for (var i = 0; i < 5; i++) {
    items.push({ id: 20 + i, name: 'Small item ' + i, hsn: '1006', price: 0.1, qty: 1 });
  }
  var order = billedOrder(items, 'WELCOME');
  var figures = invoice.computeInvoiceFigures(order);

  assert.equal(order.discount, 0.03);
  assert.deepEqual(figures.rows.map(function (row) { return row.discount; }), [0.01, 0.01, 0.01, 0, 0]);
  assert.equal(figures.rows.reduce(function (sum, row) { return sum + row.discount; }, 0), order.discount);
  assert.equal(figures.tax, order.tax);
  assert.equal(figures.total, order.total);
});

test('rendered invoice does not warn when figures match the stored billed total', function () {
  var order = billedOrder([
    { id: 5, name: 'Rice', sku: 'RICE', hsn: '1006', price: 800, qty: 1 },
    { id: 6, name: 'Tea', sku: 'TEA', hsn: '0902', price: 200, qty: 1 }
  ], 'SAVE10');

  var html = invoice.render(order);

  assert.doesNotMatch(html, /Accountant Reconciliation Notice/);
  assert.match(html, /Discount/);
  assert.match(html, /Taxable Value/);
  assert.match(html, /CGST \+ SGST \(Total GST\)<\/td><td class="r">[^<]*68\.40/);
  assert.match(html, /720\.00/);
  assert.match(html, /180\.00/);
  assert.match(html, /968\.40/);
  assert.doesNotMatch(html, /1062\.00/);
});
