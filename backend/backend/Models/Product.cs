namespace backend.Models
{
	public class Product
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

		public List<ProductItem> Items { get; set; } = new();
	}
	public class ProductItem
	{
		public int Id { get; set; }
		public int ProductId { get; set; }       
		public Product? Product { get; set; }     
		public decimal Quantity { get; set; }
		public string Size { get; set; } = "";
		public decimal PurchaseRate { get; set; } 
		public decimal SaleRate { get; set; }

	}
	public class ProductDto
	{
		public int SupplierId { get; set; }
		public int UomId { get; set; }
		public string FabricName { get; set; } = "";
		public string Category { get; set; } = "";
		public decimal TotalAmount { get; set; }
		public string? Type { get; set; }
		public List<ProductItemDto> Items { get; set; } = new();
	}
	public class ProductItemDto
	{
		public int? Id { get; set; }
		public decimal Quantity { get; set; }
		public string Size { get; set; } = "";
		public decimal PurchaseRate { get; set; }
		public decimal SaleRate { get; set; }
	}
}
