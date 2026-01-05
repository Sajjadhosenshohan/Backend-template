interface IPaginationOptions {
  page?: number;
  limit?: number;
  order?: string;
}

interface IPaginationResult {
  page: number;
  limit: number;
  skip: number;
  sortBy: string;
  sortOrder: "asc" | "desc";
}

const calculatePagination = (
  options: IPaginationOptions
): IPaginationResult => {
  const page = Number(options.page) || 1;
  const limit = Number(options.limit) || 10;
  const skip = (page - 1) * limit;

  const sortQuery = options.order || "-createdAt";
  const sortBy = sortQuery.startsWith("-")
    ? sortQuery.slice(1)
    : sortQuery;

  const sortOrder: "asc" | "desc" = sortQuery.startsWith("-")
    ? "desc"
    : "asc";

  return {
    page,
    limit,
    skip,
    sortBy,
    sortOrder,
  };
};

export default calculatePagination;