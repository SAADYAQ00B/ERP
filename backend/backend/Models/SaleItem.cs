namespace backend.Models
{
	public class SaleItem
	{
	public int Id{  get; set; }
	public int SaleId{ get; set; }
	public Sale? Sale{ get; set; }
	public int ProductItemId { get; set; }
	public ProductItem? ProductItem { get; set; }
	public decimal Quantity { get; set; }
	public decimal SaleRate { get; set; }
	public decimal LineTotal { get; set; }
	}
}
