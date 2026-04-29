using System;
using System.Threading.Tasks;
using Microsoft.Owin;
using Owin;
using Microsoft.AspNet.SignalR;

[assembly: OwinStartup(typeof(Cannon.Startup))]

namespace Cannon
{
	public class Startup
	{
		public void Configuration(IAppBuilder app)
		{
			var hubconfig = new HubConfiguration() { EnableDetailedErrors = true };
			app.MapSignalR();
		}
	}
}
