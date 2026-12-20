'use strict';
// Every Forge function handler referenced from manifest.yml.
const panel = require('./resolvers/panel');
const setup = require('./resolvers/setup');
const { requireEvidence } = require('./validator/requireEvidence');
const { getAnomaly } = require('./actions/getAnomaly');
const { findSimilarAnomalies } = require('./actions/findSimilarAnomalies');
const { findTestReports } = require('./actions/findTestReports');

exports.panelResolver = panel.handler;
exports.setupResolver = setup.handler;
exports.requireEvidence = requireEvidence;
exports.getAnomaly = getAnomaly;
exports.findSimilarAnomalies = findSimilarAnomalies;
exports.findTestReports = findTestReports;
