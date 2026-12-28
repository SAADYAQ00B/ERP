namespace backend.Models
{
	public class Payment
	{
		public int Id { get; set; }
		public int? SupplierId { get; set; }
		public Supplier? Supplier { get; set; }
		public int? PartyId { get; set; }
		public Parties? Party { get; set; }
		public int? FabricSupplierId { get; set; }
		public FabricSupplier? FabricSupplier { get; set; }
		public decimal Amount { get; set; }
		public DateTime PaymentDate { get; set; }
		public string Method { get; set; } = "";
		public string? Reference { get; set;}
		public string? ProofImage { get; set; }
		public string? Note { get; set; }
		public decimal? BalanceAfter { get; set; }
	}

	public class PaymentDto
	{
		public int? SupplierId { get; set; }
		public int? PartyId { get; set; }
		public int? FabricSupplierId { get; set; }
		public decimal Amount { get; set; }
		public DateTime PaymentDate { get; set; }
		public string Method { get; set; } = "";
		public string? Reference { get; set; }
		public string? ProofImage { get; set; }
		public string? Note { get; set; }

	}
}

