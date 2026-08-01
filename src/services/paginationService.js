const pagination = require("../utils/pagination");

const PaginationService = {
  /**
   * Calculates MongoDB skip and limit parameters.
   */
  getPaginationParams: (queryPage, queryLimit, maxLimit = 100) => {
    // Delegates directly to src/utils/pagination.js
    const options = pagination.getPaginationOptions(queryPage, queryLimit);
    
    // Ensures limit does not exceed maxLimit
    const limit = Math.min(options.limit, maxLimit);
    const skip = (options.page - 1) * limit;

    return { page: options.page, limit, skip };
  },

  /**
   * Formats the final JSON response to include helpful pagination metadata.
   */
  formatPaginatedResponse: (data, totalDocuments, page, limit) => {
    const totalPages = Math.ceil(totalDocuments / limit) || 1;
    
    return {
      data,
      pagination: {
        totalRecords: totalDocuments,
        currentPage: page,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1,
      }
    };
  },

  // ==========================================
  // 🔥 NEW: Teacher's Strategy for Embedded Arrays
  // ==========================================
  
  /**
   * Paginates an in-memory array. 
   * Specifically built for paginating Group `members` and `pendingRequests` 
   * without needing complex MongoDB aggregation pipelines.
   */
  paginateArray: (array = [], queryPage, queryLimit, maxLimit = 100) => {
    // 1. Reuse your exact existing logic to get safe skip/limit values
    const { page, limit, skip } = PaginationService.getPaginationParams(queryPage, queryLimit, maxLimit);
    
    // 2. Slice the embedded array safely
    const totalDocuments = array.length;
    const paginatedData = array.slice(skip, skip + limit);
    
    // 3. Reuse your exact existing format response
    return PaginationService.formatPaginatedResponse(paginatedData, totalDocuments, page, limit);
  }
};

module.exports = PaginationService;