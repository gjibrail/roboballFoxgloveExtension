exports.webpack = function webpack(config) {
  config.module.rules.push({
    test: /Nasalization (?:Rg|MonoNumeric)\.otf$/,
    type: "asset/inline",
  });
  return config;
};
