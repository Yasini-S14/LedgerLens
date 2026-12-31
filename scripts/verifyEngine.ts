import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FilingsValidationError,
  buildDerivedMetrics,
  parseFilingDate,
  processFilingsDataset,
} from '../src/lib/dataEngine.ts';

const jsonPath = path.resolve('Public/data/filings.json');
const raw = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));

// 1. Real dataset assertions
const dataset = processFilingsDataset(raw);
assert.equal(dataset.company.name, 'Tarangini Packaging Private Limited');
assert.equal(dataset.company.totalRawRecords, 19);
assert.equal(dataset.company.uniqueFilingIds, 18);
assert.equal(dataset.company.duplicateCount, 1);
assert.equal(dataset.duplicateFilings[0].id, 'S1081');
assert.equal(dataset.canonicalFilings.length, 18);
assert.deepEqual(dataset.missingYears, ['2020-21']);
assert.equal(dataset.revisions.length, 1);
assert.equal(dataset.revisions[0].original.id, 'S1166');
assert.equal(dataset.revisions[0].revised.id, 'S1171');
assert.equal(dataset.revisions[0].revenueDeltaInr, 1_000_000);
assert.equal(dataset.revisions[0].profitDeltaInr, -170_000);
assert.equal(dataset.revisions[0].daysBetweenFilings, 49);
assert.equal(dataset.unitComparisons.length, 1);
assert.equal(dataset.unitComparisons[0].filingId, 'S1239');
assert.equal(dataset.unitComparisons[0].declaredRevenueInr, 891_000);
assert.equal(dataset.unitComparisons[0].suspectedRevenueInr, 89_100_000);
assert.equal(dataset.company.loans[0].hasChronologyConflict, true);
assert.equal(dataset.company.loans[0].daysDelta, -204);
assert.deepEqual(dataset.company.currentDirectors.sort(), ['Farah Khan', 'Meera Joshi']);

// 2. Derived metrics: Default declared basis
const defaultMetrics = buildDerivedMetrics(dataset, {
  useSuspectedScaleForAnomaly: false,
  useOriginalForRevised: false,
});
assert.equal(defaultMetrics.totalRevenueInr, 271_221_000);
assert.equal(defaultMetrics.totalProfitInr, 18_347_000);
assert.equal(defaultMetrics.profitableYears, 6);
assert.equal(defaultMetrics.lossYears, 2);
assert.equal(defaultMetrics.reportedYears, 8);
assert.ok(Math.abs((defaultMetrics.cagrPct ?? 0) - 67.21) < 0.05);

// 3. Derived metrics: S1239 crore-scale comparison toggle
const scaledMetrics = buildDerivedMetrics(dataset, {
  useSuspectedScaleForAnomaly: true,
  useOriginalForRevised: false,
});
assert.equal(scaledMetrics.totalRevenueInr, 359_430_000);
assert.equal(scaledMetrics.totalProfitInr, 25_970_000);
const fy2324 = scaledMetrics.series.find((s) => s.financialYear === '2023-24');
assert.ok(Math.abs((fy2324?.yoyRevenuePct ?? 0) - 39.66) < 0.05);

// 4. Derived metrics: Original S1166 toggle
const origMetrics = buildDerivedMetrics(dataset, {
  useSuspectedScaleForAnomaly: false,
  useOriginalForRevised: true,
});
assert.equal(origMetrics.totalRevenueInr, 270_221_000); // -10L
assert.equal(origMetrics.totalProfitInr, 18_517_000);  // +1.7L

// 5. Invalid date handling
assert.equal(parseFilingDate('29/10/2019').iso, '2019-10-29');
assert.equal(parseFilingDate('29/10/2019').format, 'DD/MM/YYYY');
assert.equal(parseFilingDate('2021-02-30').valid, false);
assert.equal(parseFilingDate('garbage').valid, false);
assert.equal(parseFilingDate(null).format, 'MISSING');

// 6. Malformed payload validation
assert.throws(() => processFilingsDataset(null), FilingsValidationError);
assert.throws(() => processFilingsDataset({ company: '' , filings: [] }), FilingsValidationError);
assert.throws(() => processFilingsDataset({ company: 'X', filings: 'nope' }), FilingsValidationError);

// 7. Empty filings array handled gracefully
const empty = processFilingsDataset({ company: 'Empty Co', filings: [] });
assert.equal(empty.allFilings.length, 0);
assert.equal(empty.annualSeries.length, 0);

console.log('ALL DATA ENGINE ASSERTIONS PASSED');
