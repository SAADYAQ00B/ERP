namespace backend.Models
{
	public class FabricPurchase
	{
		public int Id { get; set; }
		public int FabricSupplierId { get; set; }
		public FabricSupplier? FabricSupplier { get; set; }
		public int UomId { get; set; }
		public uom? Uom { get; set; }
		public string FabricName { get; set; } = "";
		public string Category { get; set; } = "";
		public decimal TotalAmount { get; set; }
		public string? Type { get; set; }
		public DateTime PurcahseDate { get; set; } = DateTime.Now;
		public bool IsActive { get; set; } = true;
		public List<FabricPurchaseItem> Items { get; set; } = new();
	}

	public class FabricPurchaseItem
	{
		public int Id { get; set; }
		public int FabricPurchaseId { get; set; }
		public FabricPurchase? FabricPurchase { get; set; }
		public string Colour { get; set; } = "";
		public decimal Quantity { get; set; }
		public string? Size { get; set; }
		public decimal? PurchaseRate { get; set; }
	}

	// Supplier ko diya hua fabric
	public class FabricIssue
	{
		public int Id { get; set; }
		public int SupplierId { get; set; }
		public Supplier? Supplier { get; set; }
		public int FabricPurchaseItemId { get; set; }
		public FabricPurchaseItem? FabricPurchaseItem { get; set; }
		public decimal Quantity { get; set; }
		public decimal Rate { get; set; }
		public bool IsApproved { get; set; }
		public DateTime Date { get; set; } = DateTime.Now;
	}

	// Wapsi: FabricIssueId ho to supplier se aaya, null ho to fabric supplier ko gaya
	public class FabricReturn
	{
		public int Id { get; set; }
		public int FabricPurchaseItemId { get; set; }
		public FabricPurchaseItem? FabricPurchaseItem { get; set; }
		public int? FabricIssueId { get; set; }
		public FabricIssue? FabricIssue { get; set; }
		public decimal Quantity { get; set; }
		public decimal Rate { get; set; }
		public string? Reason { get; set; }
		public DateTime Date { get; set; } = DateTime.Now;
	}

	// DTOs
	public class FabricPurchaseDto
	{
		public int FabricSupplierId { get; set; }
		public int UomId { get; set; }
		public string FabricName { get; set; } = "";
		public string Category { get; set; } = "";
		public decimal TotalAmount { get; set; }
		public string? Type { get; set; }
		public List<FabricItemDto> Items { get; set; } = new();
	}

	public class FabricItemDto
	{
		public int? Id { get; set; }
		public string Colour { get; set; } = "";
		public decimal Quantity { get; set; }
		public string? Size { get; set; }
		public decimal? PurchaseRate { get; set; }
	}

	public class FabricIssueDto
	{
		public int SupplierId { get; set; }
		public int FabricPurchaseItemId { get; set; }
		public decimal Quantity { get; set; }
		public decimal Rate { get; set; }
	}

	public class FabricReturnDto
	{
		public int? FabricIssueId { get; set; }
		public int FabricPurchaseItemId { get; set; }
		public decimal Quantity { get; set; }
		public string? Reason { get; set; }
	}
}