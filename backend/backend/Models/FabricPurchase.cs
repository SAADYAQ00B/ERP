namespace backend.Models
{
	public class FabricPurchase
	{
	public int Id { get; set; }
	public int SupplierId { get; set; }
	public Supplier? Supplier { get; set; }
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
		public decimal SaleRate { get; set; }

	}


			// DTO //
	public class FabricPurchaseDto
	{
		public int SupplierId { get; set; }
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
		public decimal SaleRate { get; set; }
	}
}
