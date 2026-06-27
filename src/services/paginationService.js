const PaginationService = {
  /**
   * Calculates MongoDB skip and limit parameters.
   */
  getPaginationParams: (queryPage, queryLimit, maxLimit = 100) => {
    const page = Math.max(parseInt(queryPage, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(queryLimit, 10) || 20, 1), maxLimit);
    const skip = (page - 1) * limit;

    return { page, limit, skip };
  },

  /**
   * Formats the final JSON response to include helpful pagination metadata.
   */
  formatPaginatedResponse: (data, totalDocuments, page, limit) => {
    const totalPages = Math.ceil(totalDocuments / limit);
    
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
  }
};

module.exports = PaginationService;