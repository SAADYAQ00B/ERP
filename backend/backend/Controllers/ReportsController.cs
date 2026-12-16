using backend.Data;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace backend.Controllers
{
[ApiController]
[Route("api/[controller]")]
	public class ReportsController : ControllerBase
	{
		private readonly appDb _context;

		public ReportsController(appDb context) 
		{
			  _context = context;
		}

		[HttpGet("stock")]
		public async Task<IActionResult> StockReport([FromQuery] int? supplierId, [FromQuery] DateTime? fromDate,
		[FromQuery] DateTime? toDate, [FromQuery] decimal lowStockLevel = 50)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var items = await _context.FabricPurchaseItems
					.AsNoTracking()
					.Where(i => (supplierId == null || i.FabricPurchase!.SupplierId == supplierId) &&
						(start == null || i.FabricPurchase!.PurcahseDate >= start) &&
						(end == null || i.FabricPurchase!.PurcahseDate < end))
					.OrderBy(i => i.FabricPurchase!.FabricName)
					.ThenBy(i => i.Colour)
					.Select(i => new
					{
						i,
						Sold = _context.SaleItems
							.Where(s => s.FabricPurchaseItemId == i.Id)
							.Sum(s => (decimal?)s.Quantity) ?? 0
					})
					.Select(x => new
					{
						x.i.Id,
						FabricName = x.i.FabricPurchase!.FabricName,
						x.i.FabricPurchase.Category,
						x.i.Colour,
						SupplierName = x.i.FabricPurchase.Supplier!.Name,
						Unit = x.i.FabricPurchase.Uom!.um,
						PurchaseDate = x.i.FabricPurchase.PurcahseDate,
						Purchased = x.i.Quantity,
						x.Sold,
						Current = x.i.Quantity - x.Sold,
						x.i.SaleRate
					})
					.ToListAsync();

				var summary = new
				{
					TotalItems = items.Count,
					OutOfStock = items.Count(x => x.Current <= 0),
					LowStock = items.Count(x => x.Current > 0 && x.Current <= lowStockLevel)
				};

				return Ok(new { summary, items });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Stock Report" });
			}
		}


		[HttpGet("sales")]

		public async Task<IActionResult> salesreports([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] int? partyId)
		{
		try{

				var salesQuery = _context.Sales.AsNoTracking();

				if(fromDate.HasValue)
				{
					salesQuery = salesQuery.Where(s => s.Date >= fromDate.Value.Date);
				}

				if(toDate.HasValue){
					salesQuery = salesQuery.Where(s => s.Date < toDate.Value.Date.AddDays(1));
				}

				if(partyId.HasValue){
					salesQuery = salesQuery.Where(s => s.PartyId == partyId.Value);
				}

				var bills = await salesQuery
				.OrderByDescending(s => s.Id)
				.Select(s => new
				{

					s.Id,
					s.Date,
					s.CustomerName,
					s.PaymentType,
					s.SubTotal,
					s.Discount,
					s.TotalAmount,
					s.PaidAmount
				})
				.ToListAsync();

				var billIds = bills.Select(b => b.Id).ToList();

				var itemRows = await _context.SaleItems
					.AsNoTracking()
					.Where(i => billIds.Contains(i.SaleId))
					.Select(i => new
					{
						FabricName = i.FabricPurchaseItem!.FabricPurchase!.FabricName,
						i.LineTotal
					})
					.ToListAsync();

				decimal gross = bills.Sum(b => b.TotalAmount);
				decimal cashReceived = bills.Sum(b => b.PaidAmount);

				var topFabrics = itemRows
					.GroupBy(r => r.FabricName)
					.Select(g => new { FabricName = g.Key, Amount = g.Sum(x => x.LineTotal) })
					.OrderByDescending(x => x.Amount)
					.Take(5)
					.ToList();

				var billList = bills.Select(b => new
				{
					b.Id,
					BillNo = $"INV-{b.Id:D4}",
					b.Date,
					b.CustomerName,
					b.PaymentType,
					b.SubTotal,
					b.Discount,
					b.TotalAmount,
					b.PaidAmount,
					Balance = b.TotalAmount - b.PaidAmount
				}).ToList();

				var summary = new
				{
					TotalBills = bills.Count,
					GrossSales = gross,
					CashReceived = cashReceived,
					CreditSales = gross - cashReceived
				};

				return Ok(new { summary, topFabrics, bills = billList });

			} catch(Exception){ 
			return StatusCode(500, new { message = "Could Not Load Sales Report" });
			}
		}


		[HttpGet("suppliers")]
		public async Task<IActionResult> SupplierReport([FromQuery] int? supplierId, [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var bought = await _context.FabricPurchases.AsNoTracking()
					.Where(p => (start == null || p.PurcahseDate >= start) && (end == null || p.PurcahseDate < end))
					.GroupBy(p => p.SupplierId)
					.Select(g => new { Id = g.Key, Amount = g.Sum(x => x.TotalAmount) })
					.ToDictionaryAsync(x => x.Id, x => x.Amount);

				var paid = await _context.Payments.AsNoTracking()
					.Where(p => p.SupplierId != null && (start == null || p.PaymentDate >= start) && (end == null || p.PaymentDate < end))
					.GroupBy(p => p.SupplierId!.Value)
					.Select(g => new { Id = g.Key, Amount = g.Sum(x => x.Amount) })
					.ToDictionaryAsync(x => x.Id, x => x.Amount);

				var rows = await _context.Suppliers.AsNoTracking()
					.Where(s => supplierId == null || s.Id == supplierId)
					.OrderBy(s => s.Name)
					.Select(s => new { s.Id, s.Name, s.Phone, Remaining = s.OpeningBalance })
					.ToListAsync();

				var suppliers = rows.Select(s => new
				{
					s.Id,
					s.Name,
					s.Phone,
					Purchased = bought.GetValueOrDefault(s.Id),
					Paid = paid.GetValueOrDefault(s.Id),
					s.Remaining
				}).ToList();

				var summary = new
				{
					TotalSuppliers = suppliers.Count,
					Purchased = suppliers.Sum(s => s.Purchased),
					Paid = suppliers.Sum(s => s.Paid),
					Remaining = suppliers.Sum(s => s.Remaining)
				};

				return Ok(new { summary, suppliers });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Supplier Report" });
			}
		}


		[HttpGet("parties")]
		public async Task<IActionResult> PartiesReports([FromQuery] int? partyId, [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate){

			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var bills = await _context.Sales.AsNoTracking()
			.Where(s => s.PartyId != null && (start == null || s.Date >= start) && (end == null || s.Date < end))
			.GroupBy(s => s.PartyId!.Value)
			.Select(g => new { Id = g.Key, Amount = g.Sum(x => x.TotalAmount), Received = g.Sum(x => x.PaidAmount) })
			.ToDictionaryAsync(x => x.Id);

				var paid = await _context.Payments.AsNoTracking()
				.Where(p => p.PartyId != null && (start == null || p.PaymentDate >= start) && (end == null || p.PaymentDate < end))
				.GroupBy(p => p.PartyId!.Value)
				.Select(g => new { Id = g.Key, Amount = g.Sum(x => x.Amount) })
				.ToDictionaryAsync(x => x.Id, x => x.Amount);

				var rows = await _context.Parties.AsNoTracking()
				.Where(c => partyId == null || c.Id == partyId)
				.OrderBy(c => c.Name)
				.Select(c => new { c.Id, c.Name, c.Phone, remaining = c.OpeningBalance })
				.ToListAsync();

				var parties = rows.Select(c =>
				{
					var b = bills.GetValueOrDefault(c.Id);
					return new
					{
						c.Id,
						c.Name,
						c.Phone,
						Billed = b?.Amount ?? 0,
						Paid = paid.GetValueOrDefault(c.Id) + (b?.Received ?? 0),
						c.remaining
					};
				}).ToList();

				var summary = new
				{
					TotalParties = parties.Count,
					Billed = parties.Sum(s => s.Billed),
					Paid = parties.Sum(s => s.Paid),
					Remaining = parties.Sum(s => s.remaining)
				};

				return Ok(new { summary, parties });

			} catch (Exception )
			{
				return StatusCode(500, new { message = "Could Not Load Parties" });
			}



		}
	}
}
