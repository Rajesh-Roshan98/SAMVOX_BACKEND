const formatPaginatedResponse = (data, totalItems, page, limit) => {
  return {
    items: data,
    meta: {
      totalItems,
      currentPage: Number(page),
      totalPages: Math.ceil(totalItems / limit),
      limit: Number(limit)
    }
  };
};

module.exports = {
  formatPaginatedResponse
};