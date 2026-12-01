var express = require('express');
var router = express.Router();
var request = require('request');

// FleetByte APIからJSONを取得する
function getJson(url, callback) {
  request({ url: url, timeout: 10000 }, function (error, response, body) {
    if (error) {
      return callback(error);
    }
    if (!response || response.statusCode !== 200) {
      return callback(new Error('API HTTP status: ' + (response ? response.statusCode : 'unknown')));
    }
    try {
      callback(null, JSON.parse(body));
    } catch (e) {
      callback(e);
    }
  });
}

// 使い方: /cars または /cars?make=TOYOTA
router.get('/', function (req, res) {
  var search = String(req.query.make || 'BMW').trim();
  if (!/^[a-zA-Z0-9][a-zA-Z0-9 -]{0,39}$/.test(search)) {
    return res.status(400).json({ error: 'メーカー名は英数字で入力してください。' });
  }

  var makesUrl = 'https://fleetcatalog.disturbingbyte.pt/v1/makes?search=' +
    encodeURIComponent(search) + '&pageSize=30';

  getJson(makesUrl, function (error, makeData) {
    if (error) {
      return res.status(502).json({ error: 'メーカー情報を取得できません。', detail: error.message });
    }

    var makes = Array.isArray(makeData.items) ? makeData.items : [];
    var make = makes.find(function (item) {
      return item.name && item.name.toUpperCase() === search.toUpperCase();
    });

    if (!make) {
      return res.json({ search: search, message: '該当するメーカーがありません。', candidates: makes });
    }

    var modelsUrl = 'https://fleetcatalog.disturbingbyte.pt/v1/makes/' +
      encodeURIComponent(make.id) + '/models?pageSize=10';

    getJson(modelsUrl, function (error, modelData) {
      if (error) {
        return res.status(502).json({ error: '車種情報を取得できません。', detail: error.message });
      }
      var models = Array.isArray(modelData.items) ? modelData.items : [];
      res.json({
        maker: make.name,
        country: make.country || null,
        modelCount: modelData.total,
        displayedModels: models.length,
        models: models.map(function (item) { return item.name; })
      });
    });
  });
});

module.exports = router;
