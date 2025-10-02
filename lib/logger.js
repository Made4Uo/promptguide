/**
 * Production logger utility
 * Provides clean logging for production while maintaining debug capabilities
 */

export const Logger = {
  // Enable debug mode for development (set to false for production)
  DEBUG_MODE: false,

  debug(...args) {
    if (this.DEBUG_MODE) {
      console.debug("🔍 Prompt Guide:", ...args);
    }
  },

  info(...args) {
    if (this.DEBUG_MODE) {
      console.log("ℹ️ Prompt Guide:", ...args);
    }
  },

  warn(...args) {
    console.warn("⚠️ Prompt Guide:", ...args);
  },

  error(...args) {
    console.error("❌ Prompt Guide:", ...args);
  },

  success(...args) {
    if (this.DEBUG_MODE) {
      console.log("✅ Prompt Guide:", ...args);
    }
  },
};
