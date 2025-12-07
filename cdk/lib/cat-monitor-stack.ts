import * as cdk from 'aws-cdk-lib';
import { aws_s3, aws_iot, aws_iam } from 'aws-cdk-lib';
import * as aws_iot_alpha from '@aws-cdk/aws-iot-alpha';
import * as aws_iot_actions_alpha from '@aws-cdk/aws-iot-actions-alpha';
import { Construct } from 'constructs';

export class CatMonitorStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    // Greengrassのコンポーネントを保存
    const componentBucket = new aws_s3.Bucket(this, 'GGComponent', {
      encryption: aws_s3.BucketEncryption.S3_MANAGED,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      blockPublicAccess: aws_s3.BlockPublicAccess.BLOCK_ALL,
    });
    new cdk.CfnOutput(this, 'GGComponentOutput', {
      value: componentBucket.bucketName,
      description: 'AWS IoT Greengrass component bucket',
      key: 'GreengrassComponentBucket',
    });

    const catGatewayTESRole = new aws_iam.Role(this, 'CatGatewayTESRole', {
      assumedBy: new aws_iam.ServicePrincipal('credentials.iot.amazonaws.com'),
    });
    catGatewayTESRole.attachInlinePolicy(
      new aws_iam.Policy(this, 'CatGatewayTESPolicy', {
        policyName: 'CatGatewayTESPolicy',
        statements: [
          new aws_iam.PolicyStatement({
            actions: [
              'logs:CreateLogGroup',
              'logs:CreateLogStream',
              'logs:PutLogEvents',
              'logs:DescribeLogStreams',
              's3:GetBucketLocation',
            ],
            resources: ['*'],
          }),
        ],
      })
    );
    componentBucket.grantRead(catGatewayTESRole);

    const catGatewayRoleAlias = new aws_iot.CfnRoleAlias(
      this,
      'CatGatewayRoleAlias',
      {
        roleAlias: 'CatGatewayRoleAlias',
        roleArn: catGatewayTESRole.roleArn,
      }
    );
    new cdk.CfnOutput(this, 'GreengrassTESRoleName', {
      value: catGatewayTESRole.roleName,
      description: 'AWS IoT Greengrass TES Role',
      key: 'GreengrassTESRole',
    });
    new cdk.CfnOutput(this, 'CatGatewayRoleAliasName', {
      value: catGatewayRoleAlias.roleAlias!,
      description: 'AWS IoT Greengrass TES Role Alias',
      key: 'GreengrassRoleAliasName',
    });

    const catgayewayIoTPolicy = new aws_iot.CfnPolicy(
      this,
      'CatgayewayIoTPolicy',
      {
        policyName: 'CatgayewayIoTPolicy',
        policyDocument: {
          Version: '2012-10-17',
          Statement: [
            {
              Effect: 'Allow',
              Action: [
                'iot:Publish',
                'iot:Subscribe',
                'iot:Receive',
                'iot:Connect',
                'iot:GetThingShadow',
                'iot:UpdateThingShadow',
                'iot:DeleteThingShadow',
                'greengrass:*',
              ],
              Resource: '*',
            },
            {
              Effect: 'Allow',
              Action: 'iot:AssumeRoleWithCertificate',
              Resource: catGatewayRoleAlias.attrRoleAliasArn,
            },
          ],
        },
      }
    );
    new cdk.CfnOutput(this, 'IoTPolicyName', {
      value: catgayewayIoTPolicy.attrId,
      description: 'AWS IoT Greengrass Thing Policy',
      key: 'IoTPolicyName',
    });

    const catGatewayThingGroup = new aws_iot.CfnThingGroup(this, 'CatGateway', {
      thingGroupName: 'CatGateway',
    });
    new cdk.CfnOutput(this, 'ThingGroupName', {
      value: catGatewayThingGroup.thingGroupName!,
      description: 'AWS IoT Greengrass Thing Group',
      key: 'GreengrassThingGroup',
    });

    new aws_iot_alpha.TopicRule(this, 'CatMonitor', {
      sql: aws_iot_alpha.IotSql.fromStringAsVer20160323(
        "SELECT * FROM 'catmon/#'"
      ),
      actions: [
        new aws_iot_actions_alpha.CloudWatchPutMetricAction({
          metricName: 'RSSI',
          metricNamespace: 'CatMon/${gateway}',
          metricUnit: 'None',
          metricValue: '${data.rssi}',
          metricTimestamp: '${received_at}',
        }),
        new aws_iot_actions_alpha.CloudWatchPutMetricAction({
          metricName: 'Battery',
          metricNamespace: 'CatMon/${gateway}',
          metricUnit: 'Percent',
          metricValue: '${data.bat}',
          metricTimestamp: '${received_at}',
        }),
      ],
    });
  }
}
