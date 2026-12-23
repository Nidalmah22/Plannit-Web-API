// middlewares/providerProfile.js
// Loads the signed-in provider's business profile (creating it on first use) and stores
// its id on req.providerProfile. Must come AFTER requireAuth and requireRole("PROVIDER").
//
// The profile is derived ONLY from the authenticated user (req.user.id); a provider or
// profile id sent by the client is never used.

const providerService = require("../services/provider.service");

async function loadProviderProfile(req, res, next) {
  const profile = await providerService.getOrCreateProfile(req.user.id);
  req.providerProfile = profile;
  return next();
}

module.exports = { loadProviderProfile };
