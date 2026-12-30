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
		public ReportsController(appDb context) => _context = context;

		// ---------- PRODUCT STOCK ----------
		[HttpGet("stock")]
		public async Task<IActionResult> StockReport([FromQuery] int? supplierId, [FromQuery] DateTime? fromDate,
			[FromQuery] DateTime? toDate, [FromQuery] decimal lowStockLevel = 50)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var items = await _context.ProductItems.AsNoTracking()
					.Where(i => (supplierId == null || i.Product!.SupplierId == supplierId) &&
						(start == null || i.Product!.PurcahseDate >= start) &&
						(end == null || i.Product!.PurcahseDate < end))
					.OrderBy(i => i.Product!.FabricName).ThenBy(i => i.Size)
					.Select(i => new
					{
						i.Id,
						i.Product!.FabricName,
						i.Product.Category,
						Colour = i.Size,
						SupplierName = i.Product.Supplier!.Name,
						Unit = i.Product.Uom!.um,
						PurchaseDate = i.Product.PurcahseDate,
						Purchased = i.Quantity,
						Sold = _context.SaleItems.Where(s => s.ProductItemId == i.Id)
							.Sum(s => (decimal?)s.Quantity) ?? 0,
						i.SaleRate
					})
					.ToListAsync();

				var list = items.Select(x => new
				{
					x.Id,
					x.FabricName,
					x.Category,
					x.Colour,
					x.SupplierName,
					x.Unit,
					x.PurchaseDate,
					x.Purchased,
					x.Sold,
					Current = x.Purchased - x.Sold,
					x.SaleRate
				}).ToList();

				var summary = new
				{
					TotalItems = list.Count,
					OutOfStock = list.Count(x => x.Current <= 0),
					LowStock = list.Count(x => x.Current > 0 && x.Current <= lowStockLevel)
				};

				return Ok(new { summary, items = list });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Stock Report" });
			}
		}

		// ---------- SALES ----------
		[HttpGet("sales")]
		public async Task<IActionResult> salesreports([FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate, [FromQuery] int? partyId)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var bills = await _context.Sales.AsNoTracking()
					.Where(s => (start == null || s.Date >= start) && (end == null || s.Date < end) &&
						(partyId == null || s.PartyId == partyId))
					.OrderByDescending(s => s.Id)
					.Select(s => new { s.Id, s.Date, s.CustomerName, s.PaymentType, s.SubTotal, s.Discount, s.TotalAmount, s.PaidAmount })
					.ToListAsync();

				var billIds = bills.Select(b => b.Id).ToList();

				var itemRows = await _context.SaleItems.AsNoTracking()
					.Where(i => billIds.Contains(i.SaleId))
					.Select(i => new { i.ProductItem!.Product!.FabricName, i.LineTotal })
					.ToListAsync();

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

				var gross = bills.Sum(b => b.TotalAmount);
				var cash = bills.Sum(b => b.PaidAmount);
				var summary = new { TotalBills = bills.Count, GrossSales = gross, CashReceived = cash, CreditSales = gross - cash };

				return Ok(new { summary, topFabrics, bills = billList });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Sales Report" });
			}
		}

		// ---------- PRODUCT SUPPLIERS ----------
		[HttpGet("suppliers")]
		public async Task<IActionResult> SupplierReport([FromQuery] int? supplierId, [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				var bought = await _context.Products.AsNoTracking()
					.Where(p => (start == null || p.PurcahseDate >= start) && (end == null || p.PurcahseDate < end))
					.GroupBy(p => p.SupplierId)
					.Select(g => new { g.Key, Amount = g.Sum(x => x.TotalAmount) })
					.ToDictionaryAsync(x => x.Key, x => x.Amount);

				var paid = await _context.Payments.AsNoTracking()
					.Where(p => p.SupplierId != null && (start == null || p.PaymentDate >= start) && (end == null || p.PaymentDate < end))
					.GroupBy(p => p.SupplierId!.Value)
					.Select(g => new { g.Key, Amount = g.Sum(x => x.Amount) })
					.ToDictionaryAsync(x => x.Key, x => x.Amount);

				var rows = await _context.Suppliers.AsNoTracking()
					.Where(s => supplierId == null || s.Id == supplierId)
					.OrderBy(s => s.Name)
					.ToListAsync();

				var issueRows = await _context.FabricIssues.AsNoTracking()
.Where(x => x.IsApproved && (start == null || x.Date >= start) && (end == null || x.Date < end))
.Select(x => new
{
	x.SupplierId,
	x.Quantity,
	x.Rate,
	Returned = _context.FabricReturns.Where(r => r.FabricIssueId == x.Id)
		.Sum(r => (decimal?)r.Quantity) ?? 0
})
.ToListAsync();

				var deducted = issueRows.GroupBy(x => x.SupplierId)
					.ToDictionary(g => g.Key, g => g.Sum(x => (x.Quantity - x.Returned) * x.Rate));

				var suppliers = rows.Select(s => new
				{
					s.Id,
					s.Name,
					s.Phone,
					Purchased = bought.GetValueOrDefault(s.Id),
					FabricDeducted = deducted.GetValueOrDefault(s.Id),
					Paid = paid.GetValueOrDefault(s.Id),
					Remaining = s.OpeningBalance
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

		// ---------- PARTIES ----------
		[HttpGet("parties")]
		public async Task<IActionResult> PartiesReports([FromQuery] int? partyId, [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
		{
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
					.Select(g => new { g.Key, Amount = g.Sum(x => x.Amount) })
					.ToDictionaryAsync(x => x.Key, x => x.Amount);

				var rows = await _context.Parties.AsNoTracking()
					.Where(c => partyId == null || c.Id == partyId)
					.OrderBy(c => c.Name)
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
						remaining = c.OpeningBalance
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
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Parties" });
			}
		}

		// ---------- FABRIC ----------
		[HttpGet("fabric")]
		public async Task<IActionResult> FabricReport([FromQuery] int? supplierId, [FromQuery] DateTime? fromDate, [FromQuery] DateTime? toDate)
		{
			try
			{
				var start = fromDate?.Date;
				var end = toDate?.Date.AddDays(1);

				// 1. Pre-aggregate totals ek dafa (26s -> <200ms!)
				var retByIssue = await _context.FabricReturns.AsNoTracking()
					.Where(r => r.FabricIssueId != null)
					.GroupBy(r => r.FabricIssueId!.Value)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				var issuedByItem = await _context.FabricIssues.AsNoTracking()
					.GroupBy(x => x.FabricPurchaseItemId)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				var retFromSupByItem = await _context.FabricReturns.AsNoTracking()
					.Where(r => r.FabricIssueId != null)
					.GroupBy(r => r.FabricPurchaseItemId)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				var sentBackByItem = await _context.FabricReturns.AsNoTracking()
					.Where(r => r.FabricIssueId == null)
					.GroupBy(r => r.FabricPurchaseItemId)
					.Select(g => new { g.Key, Qty = g.Sum(x => x.Quantity) })
					.ToDictionaryAsync(x => x.Key, x => x.Qty);

				// 2. Issues: ab FabricSupplierId AND date range dono filter honge
				var issueRows = await _context.FabricIssues.AsNoTracking()
					.Where(x => (supplierId == null || x.FabricPurchaseItem!.FabricPurchase!.FabricSupplierId == supplierId) &&
						(start == null || x.Date >= start) && (end == null || x.Date < end))
					.OrderByDescending(x => x.Id)
					.Select(x => new
					{
						x.Id,
						SupplierName = x.Supplier!.Name,
						x.Date,
						x.FabricPurchaseItem!.FabricPurchase!.FabricName,
						x.FabricPurchaseItem.Colour,
						Unit = x.FabricPurchaseItem.FabricPurchase.Uom!.um,
						x.Quantity,
						x.Rate,
						x.IsApproved
					})
					.ToListAsync();

				var issues = issueRows.Select(x =>
				{
					var returned = retByIssue.GetValueOrDefault(x.Id);
					return new
					{
						x.SupplierName,
						x.Date,
						x.FabricName,
						x.Colour,
						x.Unit,
						x.Quantity,
						Returned = returned,
						x.Rate,
						Amount = (x.Quantity - returned) * x.Rate,
						Status = x.IsApproved ? "Approved" : "Pending"
					};
				}).ToList();

				// 3. Stock: ab FabricSupplierId AND PurcahseDate range dono filter honge!
				var items = await _context.FabricPurchaseItems.AsNoTracking()
					.Where(i => (supplierId == null || i.FabricPurchase!.FabricSupplierId == supplierId) &&
						(start == null || i.FabricPurchase!.PurcahseDate >= start) &&
						(end == null || i.FabricPurchase!.PurcahseDate < end))
					.Select(i => new
					{
						i.Id,
						i.FabricPurchase!.FabricName,
						i.Colour,
						FabricSupplier = i.FabricPurchase.FabricSupplier!.Name,
						Unit = i.FabricPurchase.Uom!.um,
						Purchased = i.Quantity,
						i.PurchaseRate
					})
					.ToListAsync();

				var stock = items.Select(x =>
				{
					var given = issuedByItem.GetValueOrDefault(x.Id) - retFromSupByItem.GetValueOrDefault(x.Id);
					var sentBack = sentBackByItem.GetValueOrDefault(x.Id);
					var remaining = x.Purchased - given - sentBack;
					return new
					{
						x.FabricName,
						x.Colour,
						x.FabricSupplier,
						x.Unit,
						x.Purchased,
						Given = given,
						SentBack = sentBack,
						Remaining = remaining,
						Value = remaining * (x.PurchaseRate ?? 0)
					};
				}).ToList();

				// 4. Fabric Suppliers: ab supplierId filter yahan bhi apply hoga!
				var bought = await _context.FabricPurchases.AsNoTracking()
					.Where(p => (start == null || p.PurcahseDate >= start) && (end == null || p.PurcahseDate < end))
					.GroupBy(p => p.FabricSupplierId)
					.Select(g => new { g.Key, Amount = g.Sum(x => x.TotalAmount) })
					.ToDictionaryAsync(x => x.Key, x => x.Amount);

				var returned = await _context.FabricReturns.AsNoTracking()
					.Where(r => r.FabricIssueId == null && (start == null || r.Date >= start) && (end == null || r.Date < end))
					.GroupBy(r => r.FabricPurchaseItem!.FabricPurchase!.FabricSupplierId)
					.Select(g => new { g.Key, Amount = g.Sum(x => x.Quantity * x.Rate) })
					.ToDictionaryAsync(x => x.Key, x => x.Amount);

				var paid = await _context.Payments.AsNoTracking()
					.Where(p => p.FabricSupplierId != null && (start == null || p.PaymentDate >= start) && (end == null || p.PaymentDate < end))
					.GroupBy(p => p.FabricSupplierId!.Value)
					.Select(g => new { g.Key, Amount = g.Sum(x => x.Amount) })
					.ToDictionaryAsync(x => x.Key, x => x.Amount);

				var vendors = await _context.FabricSupplier.AsNoTracking()
					.Where(s => supplierId == null || s.Id == supplierId)
					.OrderBy(s => s.Name)
					.ToListAsync();

				var fabricSuppliers = vendors.Select(s => new
				{
					s.Name,
					s.Phone,
					Purchased = bought.GetValueOrDefault(s.Id),
					Returned = returned.GetValueOrDefault(s.Id),
					Paid = paid.GetValueOrDefault(s.Id),
					Remaining = s.OpeningBalance
				}).ToList();

				var summary = new
				{
					StockValue = stock.Sum(x => x.Value),
					Approved = issues.Where(x => x.Status == "Approved").Sum(x => x.Amount),
					Pending = issues.Where(x => x.Status == "Pending").Sum(x => x.Amount),
					Udhaar = fabricSuppliers.Sum(x => x.Remaining)
				};

				return Ok(new { summary, issues, stock, fabricSuppliers });
			}
			catch (Exception)
			{
				return StatusCode(500, new { message = "Could Not Load Fabric Report" });
			}
		}
	}
}