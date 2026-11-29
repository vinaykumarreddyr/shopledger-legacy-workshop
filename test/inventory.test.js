'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var inventory = require('../lib/inventory');
var orders = require('../lib/orders');

test('checkout accepts exactly the remaining sellable unit, including reserved stock', function () {
  var products = [
    { id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 },
    { id: 11, name: 'Byadgi Chilli Powder 500g', stock: 4, reserved: 3 }
  ];

  var items = [
    { id: 6, qty: 1 },
    { id: 11, qty: 1 }
  ];

  assert.deepEqual(inventory.check(products, items), { ok: true });
  inventory.reserve(products, items);
  assert.equal(products[0].stock, 0);
  assert.equal(products[0].reserved, 0);
  assert.equal(products[1].stock, 3);
  assert.equal(products[1].reserved, 3);
});

test('checkout still rejects quantities above sellable stock', function () {
  var products = [{ id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [{ id: 6, qty: 2 }]), {
    ok: false,
    msg: 'A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)'
  });
});

test('checkout counts duplicate product lines against the same sellable stock', function () {
  var products = [{ id: 6, name: 'A2 Gir Cow Ghee 500ml', stock: 1, reserved: 0 }];

  assert.deepEqual(inventory.check(products, [
    { id: 6, qty: 1 },
    { id: 6, qty: 1 }
  ]), {
    ok: false,
    msg: 'A2 Gir Cow Ghee 500ml is out of stock (1 sellable available)'
  });
});

test('cancelling a pending order restores physical stock by order-line id', function () {
  var db = {
    products: [
      { id: 6, sku: 'DRY-001', stock: 1, reserved: 0 },
      { id: 4, sku: 'OIL-001', stock: 22, reserved: 4 }
    ],
    orders: [{
      id: 1007,
      status: 'pending',
      paymentMode: 'khata',
      customerId: 4,
      items: [{ id: 6, qty: 2 }, { id: 4, qty: 2 }],
      total: 1407
    }],
    customers: [{ id: 4, openingBalance: 0, totalBilled: 1407, totalSettled: 0 }]
  };

  var result = orders.cancel(db, 1007, 'Cancel pending order');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[1].stock, 24);
  assert.equal(db.products[1].reserved, 4);
  assert.equal(db.customers[0].totalBilled, 0);

  var secondAttempt = orders.cancel(db, 1007, 'Duplicate cancel');
  assert.equal(secondAttempt.ok, false);
  assert.equal(db.products[0].stock, 3);
  assert.equal(db.products[1].stock, 24);
});
