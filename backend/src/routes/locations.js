const express = require('express');
const router = express.Router();

const {
  getDistrictsByProvince,
  getDivisions,
  getDivisionOfDistrict,
  getTehsils
} = require('pakdatakit/geo');

const provinces = [
  'Punjab',
  'Sindh',
  'Khyber Pakhtunkhwa',
  'Balochistan'
];

// Get provinces
router.get('/provinces', (req, res) => {
  res.json({
    provinces: [...provinces, 'Islamabad Capital Territory']
  });
});

// Get divisions of selected province
router.get('/divisions/:province', (req, res) => {
  const province = req.params.province;

  if (!provinces.includes(province)) {
    return res.json({ divisions: [] });
  }

  res.json({
    divisions: getDivisions(province)
  });
});

// Get districts of selected division
router.get('/districts/:province/:division', (req, res) => {
  const { province, division } = req.params;

  if (!provinces.includes(province)) {
    return res.json({ districts: [] });
  }

  const districts = getDistrictsByProvince(province)
    .filter(district => getDivisionOfDistrict(district) === division);

  res.json({ districts });
});

// Get tehsils of selected district
router.get('/tehsils/:district', (req, res) => {
  res.json({
    tehsils: getTehsils(req.params.district)
  });
});

module.exports = router;