'use strict';

var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');
var ledger = require('../lib/ledger');

var sampleOrders = [
  { id: 1001, date: '28/12/2021' },
  { id: 1002, date: '05/01/2022' },
  { id: 1003, date: '14/01/2022' },
  { id: 1004, date: '30/01/2022' },
  { id: 1005, date: '02/02/2022' },
  { id: 1006, date: '18/02/2022' },
  { id: 1007, date: '04/03/2022' },
  { id: 1008, date: '15/03/2022' }
];

test('order history sorts orders newest first by calendar date', function () {
  var db = { orders: sampleOrders.slice() };

  assert.deepEqual(orders.list(db, {}).map(function (order) { return order.id; }), [
    1008, 1007, 1006, 1005, 1004, 1003, 1002, 1001
  ]);
});

test('order history date range includes only dates in the inclusive range', function () {
  var db = { orders: sampleOrders.slice() };

  assert.deepEqual(orders.list(db, {
    from: '2022-01-01',
    to: '2022-02-28'
  }).map(function (order) { return order.id; }), [1006, 1005, 1004, 1003, 1002]);
});

test('recording a string settlement amount updates Khata totals numerically', function () {
  var db = {
    customers: [{
      id: 1,
      name: 'Meera Joshi',
      openingBalance: 450,
      totalBilled: 1982.01,
      totalSettled: 1200
    }],
    settlements: [],
    nextSettlementId: 501
  };

  var result = ledger.recordSettlement(db, '1', '500', 'cash', 'Part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
  assert.equal(db.settlements.length, 1);
});
